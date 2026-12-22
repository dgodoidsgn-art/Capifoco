package app.capifoco.phone

import android.content.Context
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.net.HttpURLConnection
import java.net.URL

class ApiException(message: String) : Exception(message)

/** Conversa com o Supabase só pelas funções seguras do SQL (pair_claim e health_put_many). */
object Api {
    private suspend fun rpc(fn: String, body: JSONObject): String = withContext(Dispatchers.IO) {
        val c = URL(Config.SUPABASE_URL.trimEnd('/') + "/rest/v1/rpc/" + fn).openConnection() as HttpURLConnection
        try {
            c.requestMethod = "POST"
            c.connectTimeout = 10_000
            c.readTimeout = 20_000
            c.doOutput = true
            c.setRequestProperty("Content-Type", "application/json")
            c.setRequestProperty("apikey", Config.SUPABASE_KEY)
            if (Config.SUPABASE_KEY.startsWith("eyJ")) c.setRequestProperty("Authorization", "Bearer " + Config.SUPABASE_KEY)
            c.outputStream.use { it.write(body.toString().toByteArray(Charsets.UTF_8)) }
            val code = c.responseCode
            val text = (if (code in 200..299) c.inputStream else c.errorStream)?.bufferedReader()?.use { it.readText() } ?: ""
            if (code !in 200..299) {
                val msg = runCatching { JSONObject(text).optString("message") }.getOrNull() ?: text
                throw ApiException(msg.ifBlank { "HTTP $code" })
            }
            text
        } finally {
            c.disconnect()
        }
    }

    /** troca o código de 6 dígitos (Ajustes → Relógios, no site) por uma chave própria deste celular */
    suspend fun pair(code: String): String {
        val j = JSONObject(rpc("pair_claim", JSONObject().put("p_code", code).put("p_name", "Celular · " + android.os.Build.MODEL)))
        if (!j.optBoolean("ok")) throw ApiException(j.optString("error", "codigo_invalido"))
        return j.getString("token")
    }

    /** manda vários dias de uma fonte ("hc" = Health Connect, "samsung" = Samsung Health) */
    suspend fun putDays(token: String, src: String, days: JSONObject) {
        if (days.length() == 0) return
        rpc("health_put_many", JSONObject().put("p_token", token).put("p_src", src).put("p_days", days))
    }
}

/** guarda a chave do celular e o resultado da última sincronização */
object Store {
    private fun p(ctx: Context) = ctx.getSharedPreferences("capifoco_saude", Context.MODE_PRIVATE)
    fun token(ctx: Context): String? = p(ctx).getString("token", null)
    fun setToken(ctx: Context, t: String?) = p(ctx).edit().putString("token", t).apply()
    fun lastSync(ctx: Context): Long = p(ctx).getLong("last", 0L)
    fun lastMsg(ctx: Context): String = p(ctx).getString("msg", "") ?: ""
    fun setResult(ctx: Context, ok: Boolean, msg: String) {
        val e = p(ctx).edit().putString("msg", msg)
        if (ok) e.putLong("last", System.currentTimeMillis())
        e.apply()
    }
    /** o resumo de hoje (para a tela abrir na hora, sem esperar a leitura) */
    fun today(ctx: Context): String? = p(ctx).getString("today", null)
    fun setToday(ctx: Context, json: String) = p(ctx).edit().putString("today", json).apply()
}
