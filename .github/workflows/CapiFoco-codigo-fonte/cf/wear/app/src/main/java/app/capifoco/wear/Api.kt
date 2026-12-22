package app.capifoco.wear

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.sync.Mutex
import kotlinx.coroutines.sync.withLock
import kotlinx.coroutines.withContext
import org.json.JSONArray
import org.json.JSONObject
import java.io.IOException
import java.net.HttpURLConnection
import java.net.URL
import java.text.SimpleDateFormat
import java.util.Locale

class ApiException(message: String) : Exception(message)

/**
 * Conversa com o Supabase pelas funções seguras criadas no SQL (claim_pair, watch_get, watch_put).
 * Sem internet: leituras usam a última cópia guardada e gravações entram numa fila,
 * enviada na ordem assim que a conexão volta.
 */
object Api {
    /** diferença entre o relógio do servidor e o do aparelho, em ms */
    @Volatile var skew: Long = 0L
    /** true quando a última tentativa falhou por falta de rede */
    @Volatile var offline: Boolean = false

    @Volatile private var app: Context? = null
    private val outboxLock = Mutex()

    /** true depois de acertar o relógio pelo horário exato do banco */
    @Volatile private var precise = false

    fun init(ctx: Context) {
        if (app != null) return
        app = ctx.applicationContext
        // o acerto fica guardado: alarmes e complicação usam o mesmo valor mesmo com o app fechado
        prefs()?.let { p -> if (p.getBoolean("precise", false)) { skew = p.getLong("skew", 0L); precise = true } }
    }

    /** acerta o relógio pelo horário exato do banco (milissegundos); usa a medida mais rápida de 3 */
    suspend fun syncClock() {
        var bestRtt = Long.MAX_VALUE
        var bestOff = 0L
        repeat(3) {
            try {
                val t0 = System.currentTimeMillis()
                val srv = rpc("server_now", JSONObject()).trim().trim('"').toLong()
                val t1 = System.currentTimeMillis()
                if (t1 - t0 < bestRtt) { bestRtt = t1 - t0; bestOff = srv - (t0 + t1) / 2 }
            } catch (e: Exception) { return@repeat }
        }
        if (bestRtt == Long.MAX_VALUE) return
        skew = if (kotlin.math.abs(bestOff) > 30) bestOff else 0L
        precise = true
        prefs()?.edit()?.putLong("skew", skew)?.putBoolean("precise", true)?.apply()
    }

    fun now(): Long = System.currentTimeMillis() + skew

    private fun prefs() = app?.getSharedPreferences("capifoco_api", Context.MODE_PRIVATE)

    private suspend fun rpc(fn: String, body: JSONObject): String = withContext(Dispatchers.IO) {
        val url = URL(Config.SUPABASE_URL.trimEnd('/') + "/rest/v1/rpc/" + fn)
        val c = url.openConnection() as HttpURLConnection
        try {
            c.requestMethod = "POST"
            // tempos curtos: com o celular longe, desiste rápido e usa a cópia guardada
            c.connectTimeout = if (offline) 4_000 else 6_000
            c.readTimeout = 9_000
            c.doOutput = true
            c.setRequestProperty("Content-Type", "application/json")
            c.setRequestProperty("apikey", Config.SUPABASE_KEY)
            if (Config.SUPABASE_KEY.startsWith("eyJ")) {
                c.setRequestProperty("Authorization", "Bearer " + Config.SUPABASE_KEY)
            }
            val t0 = System.currentTimeMillis()
            c.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
            val code = c.responseCode
            val t1 = System.currentTimeMillis()
            if (!precise) c.getHeaderField("Date")?.let { d ->
                runCatching {
                    val fmt = SimpleDateFormat("EEE, dd MMM yyyy HH:mm:ss zzz", Locale.US)
                    val server = fmt.parse(d)!!.time + 500
                    val off = server - (t0 + t1) / 2
                    skew = if (kotlin.math.abs(off) > 1500) off else 0L
                }
            }
            val text = (if (code in 200..299) c.inputStream else c.errorStream)
                ?.bufferedReader()?.use { it.readText() } ?: ""
            offline = false
            if (code !in 200..299) {
                val msg = runCatching { JSONObject(text).optString("message") }.getOrNull() ?: text
                throw ApiException(msg.ifBlank { "HTTP $code" })
            }
            text
        } catch (e: IOException) {
            offline = true
            throw e
        } finally {
            c.disconnect()
        }
    }

    /** troca o código de 6 dígitos por uma chave própria do relógio */
    suspend fun claimPair(code: String): String {
        val body = JSONObject().put("p_code", code).put("p_name", "Galaxy Watch")
        val j = JSONObject(rpc("pair_claim", body))
        if (!j.optBoolean("ok")) throw ApiException(j.optString("error", "codigo_invalido"))
        return j.getString("token")
    }

    /** registra o endereço de push deste relógio */
    suspend fun setFcm(token: String, fcm: String) {
        rpc("watch_set_fcm", JSONObject().put("p_token", token).put("p_fcm", fcm))
    }

    private fun parse(text: String): Map<String, JSONObject> {
        val arr = JSONArray(text)
        val out = LinkedHashMap<String, JSONObject>()
        for (i in 0 until arr.length()) {
            val row = arr.getJSONObject(i)
            out[row.getString("id")] = row.optJSONObject("data") ?: JSONObject()
        }
        return out
    }

    /** lê documentos: uma coleção inteira ou um documento só (sem rede, devolve a última cópia) */
    /** a última resposta guardada (sem internet): abre o app na hora com as tarefas e o dia */
    fun cached(coll: String, id: String? = null): Map<String, JSONObject>? =
        prefs()?.getString("g|$coll|${id ?: "*"}", null)?.let { runCatching { parse(it) }.getOrNull() }

    suspend fun get(token: String, coll: String, id: String? = null): Map<String, JSONObject> {
        val body = JSONObject().put("p_token", token).put("p_coll", coll)
        if (id != null) body.put("p_id", id)
        val key = "g|$coll|${id ?: "*"}"
        return try {
            val text = rpc("watch_get", body)
            prefs()?.edit()?.putString(key, text)?.apply()
            parse(text)
        } catch (e: IOException) {
            // o timer nunca vem da cópia guardada: quem sabe o mais novo é o próprio relógio (Store.lastTimer)
            if (coll == "root" && id == "timer") throw e
            val cached = prefs()?.getString(key, null) ?: throw e
            parse(cached)
        }
    }

    /** fichas de musculação, treinos de corrida e últimas cargas (montados no celular/site) */
    suspend fun fitGet(token: String): JSONObject {
        return try {
            val t = rpc("fit_get", JSONObject().put("p_token", token))
            prefs()?.edit()?.putString("fit", t)?.apply()
            JSONObject(t)
        } catch (e: Exception) {
            prefs()?.getString("fit", null)?.let { JSONObject(it) } ?: throw e
        }
    }

    fun fitCached(): JSONObject? = prefs()?.getString("fit", null)?.let { runCatching { JSONObject(it) }.getOrNull() }

    /** grava um treino feito; sem rede, guarda e manda depois */
    suspend fun fitLog(token: String, kind: String, id: String, data: JSONObject) {
        val q = runCatching { JSONArray(prefs()?.getString("fitq", "[]")) }.getOrNull() ?: JSONArray()
        q.put(JSONObject().put("p_token", token).put("p_kind", kind).put("p_id", id).put("p_data", data))
        prefs()?.edit()?.putString("fitq", q.toString())?.apply()
        fitFlush()
    }

    suspend fun fitFlush() {
        val q = runCatching { JSONArray(prefs()?.getString("fitq", "[]")) }.getOrNull() ?: return
        while (q.length() > 0) {
            try { rpc("fit_log", q.getJSONObject(0)) } catch (e: IOException) { break } catch (e: ApiException) { }
            q.remove(0)
            prefs()?.edit()?.putString("fitq", q.toString())?.apply()
        }
    }

    /** grava; sem rede, guarda na fila e segue normalmente */
    suspend fun put(token: String, coll: String, id: String, data: JSONObject, merge: Boolean = false) {
        val body = JSONObject().put("p_token", token).put("p_coll", coll).put("p_id", id)
            .put("p_data", data).put("p_merge", merge)
        if (hasPending()) { enqueue(body); flush(); return }
        try {
            rpc("watch_put", body)
        } catch (e: IOException) {
            enqueue(body)
        }
    }

    fun hasPending(): Boolean = (prefs()?.getString("outbox", null)?.let { runCatching { JSONArray(it).length() }.getOrNull() } ?: 0) > 0

    private suspend fun enqueue(body: JSONObject) = outboxLock.withLock {
        val p = prefs() ?: return@withLock
        val arr = runCatching { JSONArray(p.getString("outbox", null) ?: "[]") }.getOrNull() ?: JSONArray()
        arr.put(body)
        p.edit().putString("outbox", arr.toString()).apply()
    }

    /** envia a fila na ordem. Devolve true se não sobrou nada pendente. */
    suspend fun flush(): Boolean = outboxLock.withLock {
        val p = prefs() ?: return@withLock true
        var arr = runCatching { JSONArray(p.getString("outbox", null) ?: "[]") }.getOrNull() ?: JSONArray()
        while (arr.length() > 0) {
            val body = arr.getJSONObject(0)
            try {
                rpc("watch_put", body)
            } catch (e: IOException) {
                return@withLock false
            } catch (e: ApiException) {
                // dado recusado pelo servidor (ex.: relógio desconectado): descarta e segue
            }
            val rest = JSONArray()
            for (i in 1 until arr.length()) rest.put(arr.get(i))
            arr = rest
            p.edit().putString("outbox", arr.toString()).apply()
        }
        true
    }
}
