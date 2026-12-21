package app.capifoco.wear

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.os.PowerManager
import android.speech.tts.TextToSpeech
import androidx.compose.runtime.mutableDoubleStateOf
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.concurrent.futures.await
import androidx.core.app.NotificationCompat
import androidx.health.services.client.ExerciseUpdateCallback
import androidx.health.services.client.HealthServices
import androidx.health.services.client.data.Availability
import androidx.health.services.client.data.DataType
import androidx.health.services.client.data.ExerciseConfig
import androidx.health.services.client.data.ExerciseLapSummary
import androidx.health.services.client.data.ExerciseType
import androidx.health.services.client.data.ExerciseUpdate
import androidx.wear.ongoing.OngoingActivity
import androidx.wear.ongoing.Status
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject
import java.time.Duration
import java.time.Instant
import java.util.Locale

/**
 * Treinos no relógio: musculação (séries, carga e descanso) e corrida (livre ou intervalada, com GPS).
 * O estado fica aqui fora da tela: o treino continua se você sair do app ou a tela apagar.
 */
object FitSession {
    val mode = mutableStateOf("")                 // "", "lift", "run"
    // ---- musculação ----
    var workout: JSONObject = JSONObject()
    var exList: JSONArray = JSONArray()           // [[nome, séries, reps, kg, descanso], ...]
    var lastKg: JSONObject = JSONObject()
    val ei = mutableIntStateOf(0)
    val si = mutableIntStateOf(1)
    val reps = mutableIntStateOf(10)
    val kg = mutableDoubleStateOf(0.0)
    val field = mutableIntStateOf(0)              // 0 carga, 1 repetições
    val phase = mutableStateOf("work")            // work, rest, done
    val restEnd = mutableLongStateOf(0L)
    var restLen = 90
    val sets = JSONArray()
    val nSets = mutableIntStateOf(0)
    var t0 = 0L
    // ---- corrida ----
    var runName = ""
    var steps: List<IntArray> = emptyList()       // [tipo, segundos]  tipo: 1 aquecer, 2 forte, 3 leve, 4 soltar
    val cur = mutableIntStateOf(0)
    var stepStart = 0L                            // ms de treino em que o passo atual começou
    val activeMs = mutableLongStateOf(0L)
    val hr = mutableIntStateOf(0)
    val distM = mutableDoubleStateOf(0.0)
    val speed = mutableDoubleStateOf(0.0)
    val paused = mutableStateOf(false)
    val runState = mutableStateOf("idle")         // idle, starting, active, ended, error
    val error = mutableStateOf<String?>(null)
    val hrSum = mutableLongStateOf(0L); val hrN = mutableIntStateOf(0)

    fun exName(i: Int = ei.intValue): String = exList.optJSONArray(i)?.optString(0) ?: ""

    fun loadEx() {
        val e = exList.optJSONArray(ei.intValue)
        if (e == null) { phase.value = "done"; return }
        reps.intValue = e.optInt(2, 10)
        var k = e.optDouble(3, 0.0)
        if (k <= 0 && lastKg.has(e.optString(0))) k = lastKg.optDouble(e.optString(0), 0.0)
        kg.doubleValue = k
        restLen = e.optInt(4, 90)
        field.intValue = if (k > 0) 0 else 1
    }

    fun startLift(ctx: Context, w: JSONObject, last: JSONObject) {
        workout = w; exList = w.optJSONArray("ex") ?: JSONArray(); lastKg = last
        ei.intValue = 0; si.intValue = 1; phase.value = "work"
        while (sets.length() > 0) sets.remove(0)
        nSets.intValue = 0; t0 = System.currentTimeMillis()
        loadEx()
        mode.value = "lift"
        FitService.start(ctx)
    }

    fun adjust(d: Int) {
        if (field.intValue == 0) kg.doubleValue = maxOf(0.0, kg.doubleValue + d * 2.5)
        else reps.intValue = maxOf(1, reps.intValue + d)
    }

    fun setDone(ctx: Context) {
        val e = exList.optJSONArray(ei.intValue) ?: return
        sets.put(JSONObject().put("n", e.optString(0)).put("set", si.intValue).put("reps", reps.intValue).put("kg", kg.doubleValue))
        nSets.intValue = sets.length()
        Haptics.tick(ctx)
        if (si.intValue < e.optInt(1, 3)) si.intValue += 1 else { ei.intValue += 1; si.intValue = 1; loadEx() }
        if (phase.value != "done" && restLen > 0) { phase.value = "rest"; restEnd.longValue = System.currentTimeMillis() + restLen * 1000L }
    }

    fun startRun(ctx: Context, name: String, warm: Int, n: Int, on: Int, off: Int, cool: Int) {
        runName = name
        val s = ArrayList<IntArray>()
        if (warm > 0) s += intArrayOf(1, warm * 60)
        for (i in 0 until n) { s += intArrayOf(2, on); if (off > 0 && i < n - 1) s += intArrayOf(3, off) }
        if (cool > 0) s += intArrayOf(4, cool * 60)
        steps = s; cur.intValue = 0; stepStart = 0L
        activeMs.longValue = 0; hr.intValue = 0; distM.doubleValue = 0.0; speed.doubleValue = 0.0
        hrSum.longValue = 0; hrN.intValue = 0; paused.value = false; error.value = null
        runState.value = "starting"
        mode.value = "run"
        FitService.start(ctx)
    }

    /** encerra e grava (lift ou run); save=false descarta */
    fun finish(ctx: Context, save: Boolean) {
        val tk = Store.token(ctx)
        if (save && tk != null) {
            val id = (if (mode.value == "lift") "L" else "R") + System.currentTimeMillis().toString(36)
            val rec = if (mode.value == "lift") JSONObject().put("at", System.currentTimeMillis()).put("wid", workout.optString("id"))
                .put("wname", workout.optString("n")).put("sets", sets).put("dur", (System.currentTimeMillis() - t0) / 1000).put("src", "galaxy")
            else JSONObject().put("at", System.currentTimeMillis()).put("name", runName).put("dur", activeMs.longValue / 1000)
                .put("m", distM.doubleValue.toInt()).put("hr", if (hrN.intValue > 0) (hrSum.longValue / hrN.intValue).toInt() else JSONObject.NULL).put("src", "galaxy")
            if (mode.value == "lift" && sets.length() == 0) { /* nada para salvar */ } else FitService.log(ctx, tk, if (mode.value == "lift") "lift" else "run", id, rec)
        }
        FitService.stop(ctx)
        mode.value = ""
        runState.value = "idle"
    }
}

class FitService : Service() {
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Default)
    private var wake: PowerManager.WakeLock? = null
    private var tts: TextToSpeech? = null
    private var ttsOk = false
    private var exercising = false
    private var looping = false

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onCreate() {
        super.onCreate()
        tts = TextToSpeech(this) { st -> ttsOk = st == TextToSpeech.SUCCESS; if (ttsOk) tts?.language = Locale("pt", "BR") }
    }

    private fun say(t: String) { if (ttsOk) runCatching { tts?.speak(t, TextToSpeech.QUEUE_FLUSH, null, "fit") } }

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == "stop") { stopSelf(); return START_NOT_STICKY }
        goForeground()
        wake = wake ?: (getSystemService(POWER_SERVICE) as PowerManager).newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "capifoco:fit").apply { acquire(3 * 60 * 60 * 1000L) }
        if (FitSession.mode.value == "run" && !exercising) startExercise()
        if (!looping) { looping = true; scope.launch { loop() } }
        return START_NOT_STICKY
    }

    private fun goForeground() {
        val nm = getSystemService(NotificationManager::class.java)
        nm.createNotificationChannel(NotificationChannel("fit", "Treino", NotificationManager.IMPORTANCE_LOW))
        val open = PendingIntent.getActivity(this, 7, Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP), PendingIntent.FLAG_IMMUTABLE)
        val title = if (FitSession.mode.value == "run") "Corrida" else "Musculação"
        val b = NotificationCompat.Builder(this, "fit").setSmallIcon(R.drawable.ic_stat).setContentTitle(title).setContentText("Treino em andamento")
            .setOngoing(true).setContentIntent(open).setCategory(NotificationCompat.CATEGORY_WORKOUT).setColor(0xFF24926C.toInt())
        runCatching {
            OngoingActivity.Builder(this, 71, b).setStaticIcon(R.drawable.ic_stat).setTouchIntent(open)
                .setStatus(Status.Builder().addTemplate(title).build()).build().apply(this)
        }
        val n: Notification = b.build()
        if (Build.VERSION.SDK_INT >= 34) {
            val loc = FitSession.mode.value == "run" && checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION) == android.content.pm.PackageManager.PERMISSION_GRANTED
            runCatching { startForeground(71, n, if (loc) ServiceInfo.FOREGROUND_SERVICE_TYPE_HEALTH or ServiceInfo.FOREGROUND_SERVICE_TYPE_LOCATION else ServiceInfo.FOREGROUND_SERVICE_TYPE_HEALTH) }
                .onFailure { runCatching { startForeground(71, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE) } }
        } else startForeground(71, n)
    }

    private val callback = object : ExerciseUpdateCallback {
        override fun onExerciseUpdateReceived(update: ExerciseUpdate) {
            val m = update.latestMetrics
            m.getData(DataType.HEART_RATE_BPM).lastOrNull()?.value?.let { v -> if (v > 30) { FitSession.hr.intValue = v.toInt(); FitSession.hrSum.longValue += v.toLong(); FitSession.hrN.intValue += 1 } }
            m.getData(DataType.DISTANCE_TOTAL)?.total?.let { FitSession.distM.doubleValue = it }
            m.getData(DataType.SPEED).lastOrNull()?.value?.let { FitSession.speed.doubleValue = it }
            update.activeDurationCheckpoint?.let { cp -> FitSession.activeMs.longValue = cp.activeDuration.toMillis() + if (!FitSession.paused.value) Duration.between(cp.time, Instant.now()).toMillis().coerceAtLeast(0) else 0 }
            if (update.exerciseStateInfo.state.isEnded) FitSession.runState.value = "ended" else if (FitSession.runState.value == "starting") FitSession.runState.value = "active"
        }
        override fun onLapSummaryReceived(lapSummary: ExerciseLapSummary) {}
        override fun onRegistered() {}
        override fun onRegistrationFailed(throwable: Throwable) { FitSession.error.value = "Sem acesso aos sensores" }
        override fun onAvailabilityChanged(dataType: DataType<*, *>, availability: Availability) {}
    }

    private fun startExercise() {
        exercising = true
        scope.launch {
            runCatching {
                val c = HealthServices.getClient(this@FitService).exerciseClient
                c.setUpdateCallback(callback)
                val gps = checkSelfPermission(android.Manifest.permission.ACCESS_FINE_LOCATION) == android.content.pm.PackageManager.PERMISSION_GRANTED
                val cfg = ExerciseConfig.builder(ExerciseType.RUNNING)
                    .setDataTypes(setOf(DataType.HEART_RATE_BPM, DataType.DISTANCE_TOTAL, DataType.SPEED))
                    .setIsAutoPauseAndResumeEnabled(false)
                    .setIsGpsEnabled(gps)
                    .build()
                c.startExerciseAsync(cfg).await()
                FitSession.runState.value = "active"
                say(if (FitSession.steps.isEmpty()) "Corrida iniciada" else stepName(FitSession.steps[0][0]))
            }.onFailure { FitSession.error.value = "Não consegui iniciar: " + (it.message ?: ""); FitSession.runState.value = "error" }
        }
    }

    private fun stepName(k: Int) = when (k) { 1 -> "Aquecimento"; 2 -> "Forte"; 3 -> "Leve"; 4 -> "Soltando"; else -> "" }

    private suspend fun loop() {
        while (scope.isActive && FitSession.mode.value.isNotEmpty()) {
            val s = FitSession
            if (s.mode.value == "lift" && s.phase.value == "rest" && System.currentTimeMillis() >= s.restEnd.longValue) {
                s.phase.value = "work"; Haptics.breakEnd(this); say("Próxima série")
            }
            if (s.mode.value == "run" && s.runState.value == "active" && !s.paused.value) {
                // o tempo anda sozinho entre as atualizações dos sensores
                s.activeMs.longValue += 500
                if (s.steps.isNotEmpty() && s.cur.intValue < s.steps.size) {
                    val st = s.steps[s.cur.intValue]
                    val left = st[1] * 1000L - (s.activeMs.longValue - s.stepStart)
                    if (left in 2501..3000) Haptics.warn(this)
                    if (left <= 0) {
                        s.stepStart += st[1] * 1000L
                        s.cur.intValue += 1
                        runCatching { HealthServices.getClient(this@FitService).exerciseClient.markLapAsync() }
                        if (s.cur.intValue >= s.steps.size) { Haptics.done(this); say("Treino concluído. Pode soltar.") }
                        else {
                            val k = s.steps[s.cur.intValue][0]
                            if (k == 2) Haptics.recover(this) else Haptics.release(this)
                            val reps = s.steps.count { it[0] == 2 }; val rep = s.steps.take(s.cur.intValue + 1).count { it[0] == 2 }
                            say(stepName(k) + if (k == 2) ", $rep de $reps" else "")
                        }
                    }
                }
            }
            delay(500)
        }
    }

    override fun onDestroy() {
        if (exercising) runCatching { val c = HealthServices.getClient(this).exerciseClient; c.endExerciseAsync(); c.clearUpdateCallbackAsync(callback) }
        runCatching { wake?.release() }
        runCatching { tts?.shutdown() }
        scope.cancel()
        super.onDestroy()
    }

    companion object {
        fun start(ctx: Context) {
            val i = Intent(ctx, FitService::class.java)
            if (Build.VERSION.SDK_INT >= 26) ctx.startForegroundService(i) else ctx.startService(i)
        }
        fun stop(ctx: Context) { ctx.stopService(Intent(ctx, FitService::class.java)) }
        fun pause(ctx: Context, p: Boolean) {
            FitSession.paused.value = p
            runCatching { val c = HealthServices.getClient(ctx).exerciseClient; if (p) c.pauseExerciseAsync() else c.resumeExerciseAsync() }
        }
        fun log(ctx: Context, tk: String, kind: String, id: String, rec: JSONObject) {
            CoroutineScope(Dispatchers.IO).launch { runCatching { Api.fitLog(tk, kind, id, rec) } }
        }
    }
}
