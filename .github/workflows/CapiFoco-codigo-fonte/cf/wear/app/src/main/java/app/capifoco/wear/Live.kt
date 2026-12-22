package app.capifoco.wear

import okhttp3.OkHttpClient
import okhttp3.Request
import okhttp3.Response
import okhttp3.WebSocket
import okhttp3.WebSocketListener
import org.json.JSONObject
import java.net.URLEncoder
import java.util.concurrent.TimeUnit

/**
 * Aviso instantâneo: enquanto o app está aberto, fica ouvindo um canal do Supabase Realtime.
 * O site manda só "algo mudou" (sem dados); ao ouvir, o relógio busca os dados na hora.
 */
object Live {
    private val client by lazy { OkHttpClient.Builder().readTimeout(0, TimeUnit.MILLISECONDS).build() }
    @Volatile private var ws: WebSocket? = null
    @Volatile var connected: Boolean = false
        private set
    @Volatile var onPing: (() -> Unit)? = null
    private var ref = 0
    private var topic = ""

    private fun msg(topic: String, event: String, payload: JSONObject): String =
        JSONObject().put("topic", topic).put("event", event).put("payload", payload).put("ref", (++ref).toString()).toString()

    fun connect(channel: String) {
        if (ws != null) return
        topic = "realtime:$channel"
        val url = Config.SUPABASE_URL.trimEnd('/').replaceFirst("https://", "wss://") +
            "/realtime/v1/websocket?apikey=" + URLEncoder.encode(Config.SUPABASE_KEY, "UTF-8") + "&vsn=1.0.0"
        ws = client.newWebSocket(Request.Builder().url(url).build(), object : WebSocketListener() {
            override fun onOpen(webSocket: WebSocket, response: Response) {
                val config = JSONObject()
                    .put("broadcast", JSONObject().put("self", false).put("ack", false))
                    .put("presence", JSONObject().put("key", ""))
                    .put("private", false)
                webSocket.send(msg(topic, "phx_join", JSONObject().put("config", config)))
            }

            override fun onMessage(webSocket: WebSocket, text: String) {
                val j = runCatching { JSONObject(text) }.getOrNull() ?: return
                when (j.optString("event")) {
                    "phx_reply" -> if (j.optString("topic") == topic) {
                        connected = j.optJSONObject("payload")?.optString("status") == "ok"
                    }
                    // só o "algo mudou" do site faz o relógio buscar dados (o espelho da respiração não)
                    "broadcast" -> if (j.optJSONObject("payload")?.optString("event", "sync") == "sync") onPing?.invoke()
                    "phx_error", "phx_close" -> if (j.optString("topic") == topic) close()
                }
            }

            override fun onFailure(webSocket: WebSocket, t: Throwable, response: Response?) {
                if (ws === webSocket) { ws = null; connected = false }
            }

            override fun onClosed(webSocket: WebSocket, code: Int, reason: String) {
                if (ws === webSocket) { ws = null; connected = false }
            }
        })
    }

    /** o servidor derruba a conexão sem sinal de vida por 60 s */
    fun heartbeat() {
        ws?.send(msg("phoenix", "heartbeat", JSONObject()))
    }

    /**
     * espelho ao vivo: manda um recado no mesmo canal secreto (o site/PC desenha a respiração).
     * Não grava nada no banco; se ninguém estiver ouvindo, o recado só se perde.
     */
    fun send(event: String, payload: JSONObject) {
        if (!connected) return
        runCatching {
            ws?.send(msg(topic, "broadcast", JSONObject().put("type", "broadcast").put("event", event).put("payload", payload)))
        }
    }

    fun close() {
        ws?.close(1000, null)
        ws = null
        connected = false
    }
}
