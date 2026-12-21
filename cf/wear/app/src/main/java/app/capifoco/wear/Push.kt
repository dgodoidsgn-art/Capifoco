package app.capifoco.wear

import android.content.Context
import com.google.firebase.FirebaseApp
import com.google.firebase.FirebaseOptions
import com.google.firebase.messaging.FirebaseMessaging
import com.google.firebase.messaging.FirebaseMessagingService
import com.google.firebase.messaging.RemoteMessage
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.runBlocking
import kotlinx.coroutines.withTimeoutOrNull
import org.json.JSONObject

/** Avisos push: o site avisa quando o timer muda e o relógio se atualiza mesmo com o app fechado. */
object Push {
    fun enabled() = Config.FIREBASE_APP_ID.isNotBlank() && Config.FIREBASE_API_KEY.isNotBlank() &&
        Config.FIREBASE_PROJECT_ID.isNotBlank() && Config.FIREBASE_SENDER_ID.isNotBlank()

    private fun ensureApp(ctx: Context): Boolean {
        if (!enabled()) return false
        return runCatching {
            if (FirebaseApp.getApps(ctx).isEmpty()) {
                FirebaseApp.initializeApp(
                    ctx.applicationContext,
                    FirebaseOptions.Builder()
                        .setApplicationId(Config.FIREBASE_APP_ID)
                        .setApiKey(Config.FIREBASE_API_KEY)
                        .setProjectId(Config.FIREBASE_PROJECT_ID)
                        .setGcmSenderId(Config.FIREBASE_SENDER_ID)
                        .build()
                )
            }
            true
        }.getOrDefault(false)
    }

    /** chama ao abrir o app e logo depois de conectar: pega o endereço de push e envia ao banco */
    fun init(ctx: Context) {
        if (!ensureApp(ctx) || Store.token(ctx) == null) return
        runCatching {
            FirebaseMessaging.getInstance().token.addOnSuccessListener { fcm -> register(ctx, fcm) }
        }
    }

    fun register(ctx: Context, fcm: String) {
        val tk = Store.token(ctx) ?: return
        if (Store.fcmSent(ctx) == fcm) return
        Api.init(ctx)
        CoroutineScope(Dispatchers.IO).launch {
            runCatching { Api.setFcm(tk, fcm); Store.setFcmSent(ctx, fcm) }
        }
    }

    /** aplica o timer recebido: agenda alarmes e atualiza complicação, bloco e ícone */
    fun apply(ctx: Context, t: JSONObject) {
        Store.setLastTimer(ctx, t.toString())
        AlarmReceiver.schedule(ctx, t)
        Surfaces.update(ctx, t, Store.lastTask(ctx))
    }
}

class PushService : FirebaseMessagingService() {
    override fun onNewToken(token: String) {
        Push.register(this, token)
    }

    override fun onMessageReceived(message: RemoteMessage) {
        Api.init(this)
        if (message.data["kind"] != "timer") return
        // o push já traz o timer; se não vier, busca no banco (até 8 s)
        val fromPush = message.data["timer"]?.let { runCatching { JSONObject(it) }.getOrNull() }
        val tk = Store.token(this) ?: return
        val t = fromPush ?: runBlocking {
            withTimeoutOrNull(8_000) { runCatching { Api.get(tk, Logic.C_ROOT, "timer")["timer"] }.getOrNull() }
        } ?: return
        // com gravações do relógio ainda na fila (sem rede), o timer local vale mais
        if (Api.hasPending()) return
        Push.apply(this, t)
    }
}
