package app.capifoco.wear

import org.json.JSONObject
import java.text.Collator
import java.util.Calendar
import java.util.Locale

/**
 * Mesmas regras do CapiFoco no navegador, para o relógio agir sozinho:
 * iniciar, pausar, pular pausa, reiniciar, concluir pomodoro e tarefa.
 * Coleções: root/timer, root/settings, app/tasks, app/days.
 */
object Logic {
    const val C_ROOT = "root"
    const val C_TASKS = "app/tasks"
    const val C_DAYS = "app/days"

    data class Settings(
        val focus: Int = 50, val short: Int = 20, val long: Int = 180, val every: Int = 5,
        val autoBreak: Boolean = true, val autoFocus: Boolean = false, val autoDone: Boolean = true,
        val taskSort: String = "alpha", val goal: Int = 500,
        // ritmo do dia (Ajustes > Foco e pausas, no PC/celular)
        val total: Int = 10, val satOn: Boolean = true, val satTotal: Int = 8,
        val satA1: Int = 2, val satL1: Int = 120, val satA2: Int = 3, val satL2: Int = 60
    )

    /** o ritmo mais recente (para quem não recebe os ajustes por parâmetro) */
    @Volatile var rhythm = Settings()

    fun settingsOf(j: JSONObject?): Settings {
        if (j == null) return Settings()
        fun n(k: String, d: Int) = j.optInt(k, d).coerceAtLeast(1)
        val focus = n("focus", 50)
        val r = Settings(
            focus = focus, short = n("short", 20), long = n("long", 180), every = n("every", 5),
            autoBreak = j.optBoolean("autoBreak", true), autoFocus = j.optBoolean("autoFocus", false),
            autoDone = !j.has("autoDone") || j.optBoolean("autoDone", true),
            taskSort = "alpha",   // sempre pelo nome: 01-, 02-, 03-... (igual ao site e ao Garmin)
            total = n("total", 10), satOn = !j.has("satOn") || j.optBoolean("satOn", true), satTotal = n("satTotal", 8),
            satA1 = n("satA1", 2), satL1 = n("satL1", 120), satA2 = n("satA2", 3), satL2 = n("satL2", 60)
        )
        val out = r.copy(goal = (if (isSaturday() && r.satOn) r.satTotal else r.total) * focus)
        rhythm = out
        return out
    }

    fun satOwn(): Boolean = isSaturday() && rhythm.satOn
    /** focos do dia (meta) */
    fun total(): Int = if (satOwn()) rhythm.satTotal else rhythm.total

    /** minutos da pausa depois do c-ésimo foco, pelo ritmo dos Ajustes */
    fun breakMin(c: Int): Int {
        val r = rhythm
        return if (satOwn()) when (c) { r.satA1 -> r.satL1; r.satA2 -> r.satL2; else -> r.short }
        else if (c == r.every) r.long else r.short
    }

    fun isSaturday(): Boolean = java.util.Calendar.getInstance().get(java.util.Calendar.DAY_OF_WEEK) == java.util.Calendar.SATURDAY

    fun durMs(s: Settings, mode: String): Long = 60_000L * when (mode) {
        "short" -> s.short; "long" -> if (isSaturday() && s.satOn) s.satL1 else s.long; else -> s.focus
    }

    fun uid(prefix: String): String =
        prefix + java.lang.Long.toString(System.currentTimeMillis(), 36) +
            java.lang.Long.toString((Math.random() * 1_679_616).toLong(), 36)

    fun freshTimer(s: Settings, mode: String, taskId: Any?, cycle: Int, sessionId: String? = null): JSONObject {
        val d = durMs(s, mode)
        return JSONObject().put("mode", mode).put("running", false).put("endsAt", 0L)
            .put("remaining", d).put("duration", d).put("sessionId", sessionId ?: uid("s"))
            .put("taskId", taskId ?: JSONObject.NULL).put("cycle", cycle)
    }

    fun remaining(t: JSONObject): Long =
        if (t.optBoolean("running")) t.optLong("endsAt") - Api.now() else t.optLong("remaining")

    fun dayKey(ms: Long): String {
        val c = Calendar.getInstance(); c.timeInMillis = ms
        return String.format(Locale.US, "%04d-%02d-%02d", c.get(Calendar.YEAR), c.get(Calendar.MONTH) + 1, c.get(Calendar.DAY_OF_MONTH))
    }

    private fun isRep(t: JSONObject) = t.optString("repeat", "none").let { it.isNotEmpty() && it != "none" }

    fun isDue(sched: String, ms: Long): Boolean {
        val c = Calendar.getInstance(); c.timeInMillis = ms
        val w = c.get(Calendar.DAY_OF_WEEK) // 1 = domingo
        return when (sched) {
            "weekdays" -> w in Calendar.MONDAY..Calendar.FRIDAY
            "monsat" -> w != Calendar.SUNDAY
            else -> true
        }
    }

    fun doneNow(t: JSONObject): Boolean =
        if (isRep(t)) t.optJSONObject("doneDays")?.optBoolean(dayKey(Api.now()), false) == true
        else t.optBoolean("done", false)

    private fun repDue(t: JSONObject) = !isRep(t) || isDue(t.optString("repeat"), Api.now())
    private fun isFuture(t: JSONObject): Boolean {
        if (isRep(t)) return false
        val due = t.optString("due", "")
        return due.isNotEmpty() && due != "null" && due > dayKey(Api.now())
    }

    /** tarefas abertas de hoje, na mesma ordem escolhida no app */
    fun sortedOpen(tasks: Map<String, JSONObject>, s: Settings): List<String> {
        val coll = Collator.getInstance(Locale("pt", "BR")).apply { strength = Collator.PRIMARY }
        val ids = tasks.filter { (_, t) -> !doneNow(t) && repDue(t) && !isFuture(t) }.keys.toMutableList()
        fun ord(t: JSONObject) = if (t.has("order") && !t.isNull("order")) t.optDouble("order") else t.optDouble("createdAt", 0.0)
        when (s.taskSort) {
            "alpha" -> ids.sortWith { a, b -> coll.compare(tasks[a]!!.optString("title"), tasks[b]!!.optString("title")) }
            "created" -> ids.sortBy { tasks[it]!!.optDouble("createdAt", 0.0) }
            else -> ids.sortWith(compareBy({ ord(tasks[it]!!) }, { tasks[it]!!.optDouble("createdAt", 0.0) }))
        }
        return ids
    }

    fun doneToday(tasks: Map<String, JSONObject>): List<String> {
        val tk = dayKey(Api.now())
        return tasks.filter { (_, t) ->
            doneNow(t) && repDue(t) && (isRep(t) || dayKey(t.optLong("doneAt", 0L)) == tk)
        }.keys.toList()
    }

    /** quantos pomodoros completos a tarefa tem (tarefas repetidas: só hoje) */
    fun taskCount(id: String, t: JSONObject, today: JSONObject?): Int {
        if (isRep(t)) {
            val ss = today?.optJSONObject("sessions") ?: return 0
            var n = 0
            ss.keys().forEach { k -> val x = ss.optJSONObject(k); if (x != null && x.optString("taskId") == id && x.optBoolean("full", true)) n++ }
            return n
        }
        return t.optJSONObject("poms")?.length() ?: 0
    }

    /** minutos de foco registrados no dia (igual à barra de meta do site) */
    fun dayMinutes(day: JSONObject?): Double {
        val ss = day?.optJSONObject("sessions") ?: return 0.0
        var m = 0.0
        ss.keys().forEach { k -> m += ss.optJSONObject(k)?.optDouble("min", 0.0) ?: 0.0 }
        return m
    }

    fun fmtMin(min: Double): String {
        val m = Math.round(min).toInt()
        return when { m < 60 -> "${m}min"; m % 60 == 0 -> "${m / 60}h"; else -> "${m / 60}h${String.format(Locale.US, "%02d", m % 60)}" }
    }

    fun fullCount(day: JSONObject?, s: Settings): Int {
        val ss = day?.optJSONObject("sessions") ?: return 0
        var n = 0
        ss.keys().forEach { k ->
            val x = ss.optJSONObject(k) ?: return@forEach
            val full = if (x.has("full")) x.optBoolean("full") else x.optDouble("min", 0.0) >= s.focus
            if (full) n++
        }
        return n
    }

    // ---------------- respiração (Wim Hof) ----------------

    const val C_BREATH = "app/breath"
    const val C_HABITS = "app/habits"

    data class BreathCfg(val rounds: Int = 3, val breaths: Int = 30, val pace: String = "normal", val recover: Int = 20) {
        fun toJson(): JSONObject = JSONObject().put("rounds", rounds).put("breaths", breaths).put("pace", pace).put("recover", recover)
        /** segundos de inspirar e soltar, iguais aos do site */
        fun paceMs(): Pair<Long, Long> = when (pace) { "slow" -> 2500L to 2500L; "fast" -> 1500L to 1500L; else -> 2000L to 2000L }
    }

    /** o Wim Hof segue o que você configurar no PC/celular (rodadas, respirações, ritmo e recuperação) */
    fun breathOf(settings: JSONObject?): BreathCfg {
        val b = settings?.optJSONObject("breath") ?: return BreathCfg()
        return BreathCfg(
            rounds = b.optInt("rounds", 3).coerceIn(1, 10),
            breaths = b.optInt("breaths", 30).coerceIn(10, 60),
            pace = b.optString("pace", "normal").ifEmpty { "normal" },
            recover = b.optInt("recover", 20).coerceIn(5, 40))
    }

    /** ritmo de respiração por tempos (Box, 5×5, 4-7-8, personalizado), escolhido no PC/celular */
    data class Pat(val name: String = "Box", val inh: Int = 4, val hold: Int = 4, val out: Int = 4, val hold2: Int = 4, val cycles: Int = 4) {
        val cycleSec: Int get() = inh + hold + out + hold2
    }
    fun patOf(settings: JSONObject?): Pat {
        val b = settings?.optJSONObject("brPat") ?: return Pat()
        return Pat(b.optString("name", "Box").ifEmpty { "Box" }, b.optInt("in", 4).coerceIn(1, 12), b.optInt("hold", 4).coerceIn(0, 20),
            b.optInt("out", 4).coerceIn(1, 16), b.optInt("hold2", 0).coerceIn(0, 20), b.optInt("cy", 4).coerceIn(1, 60))
    }

    suspend fun saveBreathCfg(token: String, c: BreathCfg) =
        Api.put(token, C_ROOT, "settings", JSONObject().put("breath", c.toJson()), true)

    /** grava a sessão no mesmo histórico do site e marca o hábito de respiração de hoje, se houver */
    suspend fun saveBreath(token: String, holds: List<Int>, c: BreathCfg, hr: JSONObject? = null) {
        val rec = JSONObject().put("at", Api.now()).put("holds", org.json.JSONArray(holds))
            .put("rounds", holds.size).put("breaths", c.breaths)
        if (hr != null) rec.put("hr", hr)
        Api.put(token, C_BREATH, uid("b"), rec, false)
        val k = dayKey(Api.now())
        val re = Regex("respira|breath|wim ?hof", RegexOption.IGNORE_CASE)
        Api.get(token, C_HABITS).forEach { (id, h) ->
            if (!re.containsMatchIn(h.optString("name")) || !isDue(h.optString("sched"), Api.now())) return@forEach
            val tgt = maxOf(1, h.optInt("target", 1))
            val n = when (val v = h.optJSONObject("checks")?.opt(k)) { true -> tgt; is Number -> v.toInt(); else -> 0 }
            if (n < tgt) Api.put(token, C_HABITS, id, JSONObject().put("checks", JSONObject().put(k, tgt)), true)
        }
    }

    // ---------------- nova fase (contador desde o início) ----------------

    suspend fun getPhase(token: String): JSONObject? = Api.get(token, C_ROOT, "phase")["phase"]

    /** começa a contar agora (sem apagar o histórico, se já existir) */
    suspend fun startPhase(token: String, old: JSONObject?): JSONObject {
        val n = JSONObject().put("name", old?.optString("name")?.takeIf { it.isNotBlank() } ?: "Nova fase")
            .put("start", Api.now()).put("best", old?.optLong("best") ?: 0L)
            .put("history", old?.optJSONArray("history") ?: org.json.JSONArray())
        Api.put(token, C_ROOT, "phase", n, false)
        return n
    }

    /** recomeça do zero: sem histórico nem recorde (só o nome continua) */
    suspend fun resetPhase(token: String, ph: JSONObject): JSONObject {
        val n = JSONObject().put("name", ph.optString("name").takeIf { it.isNotBlank() } ?: "Nova fase")
            .put("start", Api.now()).put("best", 0L).put("history", org.json.JSONArray())
        Api.put(token, C_ROOT, "phase", n, false)
        return n
    }

    // ---------------- ações ----------------

    suspend fun putTimer(token: String, t: JSONObject) = Api.put(token, C_ROOT, "timer", t, false)

    suspend fun start(token: String, t: JSONObject): JSONObject {
        if (t.optBoolean("running")) return t
        val n = JSONObject(t.toString()).put("running", true).put("endsAt", Api.now() + t.optLong("remaining"))
        putTimer(token, n); return n
    }

    suspend fun pause(token: String, t: JSONObject): JSONObject {
        if (!t.optBoolean("running")) return t
        val n = JSONObject(t.toString()).put("running", false).put("remaining", maxOf(0L, t.optLong("endsAt") - Api.now()))
        putTimer(token, n); return n
    }

    suspend fun skipBreak(token: String, t: JSONObject, s: Settings): JSONObject {
        if (t.optString("mode") == "focus") return t
        val n = freshTimer(s, "focus", t.opt("taskId"), 0)
        putTimer(token, n); return n
    }

    /** durante a pausa curta: vira pausa longa, contando do zero a partir de agora */
    suspend fun toLong(token: String, t: JSONObject, s: Settings): JSONObject {
        if (t.optString("mode") != "short") return t
        val n = freshTimer(s, "long", t.opt("taskId"), t.optInt("cycle", 0))
        n.put("running", true).put("endsAt", Api.now() + n.optLong("duration"))
        putTimer(token, n); return n
    }

    suspend fun selectTask(token: String, t: JSONObject, id: String?): JSONObject {
        val n = JSONObject(t.toString()).put("taskId", id ?: JSONObject.NULL)
        putTimer(token, n); return n
    }

    suspend fun logSession(token: String, tasks: Map<String, JSONObject>, sid: String, min: Double, taskId: String?, at: Long, full: Boolean) {
        val key = dayKey(at)
        val task = taskId?.let { tasks[it] }
        val entry = JSONObject().put("min", min).put("taskId", taskId ?: JSONObject.NULL)
            .put("title", task?.optString("title") ?: "").put("cat", task?.opt("cat") ?: JSONObject.NULL)
            .put("at", at).put("full", full)
        Api.put(token, C_DAYS, key, JSONObject().put("date", key).put("sessions", JSONObject().put(sid, entry)), true)
        if (task != null && taskId != null) {
            val fld = if (full) "poms" else "pmin"
            Api.put(token, C_TASKS, taskId, JSONObject().put(fld, JSONObject().put(sid, min)), true)
        }
    }

    suspend fun reset(token: String, t: JSONObject, s: Settings, tasks: Map<String, JSONObject>): JSONObject {
        if (t.optString("mode") == "focus") {
            val el = t.optLong("duration") - maxOf(0L, remaining(t))
            if (el >= 60_000L) {
                val min = Math.round(el / 6000.0) / 10.0
                logSession(token, tasks, t.optString("sessionId") + "p", min, t.optString("taskId").takeIf { it.isNotEmpty() && it != "null" }, Api.now(), false)
            }
        }
        val n = freshTimer(s, t.optString("mode", "focus"), t.opt("taskId"), t.optInt("cycle", 0))
        putTimer(token, n); return n
    }

    suspend fun markDone(token: String, id: String, t: JSONObject) {
        val nowMs = Api.now()
        if (isRep(t)) Api.put(token, C_TASKS, id, JSONObject().put("doneDays", JSONObject().put(dayKey(nowMs), true)).put("doneAt", nowMs), true)
        else Api.put(token, C_TASKS, id, JSONObject().put("done", true).put("doneAt", nowMs), true)
    }

    suspend fun completeTask(token: String, t: JSONObject, tasks: Map<String, JSONObject>): JSONObject {
        val id = t.optString("taskId").takeIf { it.isNotEmpty() && it != "null" } ?: return t
        tasks[id]?.let { markDone(token, id, it) }
        val n = JSONObject(t.toString()).put("taskId", JSONObject.NULL)
        putTimer(token, n); return n
    }

    /** o tempo acabou: registra o pomodoro, conclui a tarefa se atingiu a estimativa e prepara a próxima etapa */
    suspend fun complete(token: String, t: JSONObject): JSONObject {
        val s = settingsOf(Api.get(token, C_ROOT, "settings")["settings"])
        val endsAt = t.optLong("endsAt")
        val overdue = Api.now() - endsAt > 90_000L
        val mode = t.optString("mode", "focus")
        var nextTaskId: String? = t.optString("taskId").takeIf { it.isNotEmpty() && it != "null" }
        var cycle = 0
        var nextMode = "focus"
        var breakDur = 0L
        if (mode == "focus") {
            val tasks = Api.get(token, C_TASKS)
            logSession(token, tasks, t.optString("sessionId"), Math.round(t.optLong("duration") / 60000.0).toDouble(), nextTaskId, endsAt, true)
            val today = Api.get(token, C_DAYS, dayKey(endsAt))[dayKey(endsAt)]
            if (s.autoDone && nextTaskId != null) {
                val task = tasks[nextTaskId]
                if (task != null && !doneNow(task)) {
                    val fresh = Api.get(token, C_TASKS, nextTaskId)[nextTaskId] ?: task
                    if (taskCount(nextTaskId, fresh, today) >= maxOf(1, fresh.optInt("est", 1))) {
                        markDone(token, nextTaskId, fresh)
                        val after = Api.get(token, C_TASKS)
                        nextTaskId = sortedOpen(after, s).firstOrNull()
                    }
                }
            }
            val c = fullCount(today, s)
            // semana: 5 focos → pausa de 3h → 5 focos; sábado: 2 → 2h → 1 → 1h → 5 (o último foco não tem pausa)
            val total = total()
            nextMode = when { c >= total -> "focus"; breakMin(c) > rhythm.short -> "long"; else -> "short" }
            breakDur = breakMin(c) * 60_000L
            cycle = c
        }
        val n = freshTimer(s, nextMode, nextTaskId, cycle, "s" + java.lang.Long.toString(endsAt, 36))
        val auto = nextMode != "focus"   // a pausa começa sozinha; o foco espera o seu play
        if (auto && breakDur > 0) n.put("duration", breakDur).put("remaining", breakDur)   // pausa com a duração certa para este ponto do dia
        if (auto && !overdue) {
            n.put("running", true).put("endsAt", endsAt + n.optLong("duration"))
        }
        putTimer(token, n)
        return n
    }
}
