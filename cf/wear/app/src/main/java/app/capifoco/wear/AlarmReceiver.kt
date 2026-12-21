package app.capifoco.wear

import android.app.AlarmManager
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.BroadcastReceiver
import android.content.Context
import android.content.Intent
import android.os.Build
import androidx.core.app.NotificationCompat
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import org.json.JSONObject

/** Toca quando o pomodoro ou a pausa termina: vibra, avisa e registra no banco. */
class AlarmReceiver : BroadcastReceiver() {
    override fun onReceive(context: Context, intent: Intent) {
        Api.init(context)
        // anel do atalho: atualiza o progresso (só quando a tela acorda; não acorda o relógio sozinho)
        if (intent.getBooleanExtra("ring", false)) {
            runCatching {
                listOf(RingComplicationService::class.java, TimerComplicationService::class.java).forEach { c ->
                    androidx.wear.watchface.complications.datasource.ComplicationDataSourceUpdateRequester
                        .create(context, android.content.ComponentName(context, c)).requestUpdateAll()
                }
            }
            val t = Store.lastTimer(context)?.let { runCatching { JSONObject(it) }.getOrNull() }
            if (t != null && t.optBoolean("running") && Logic.remaining(t) > 0L) scheduleRing(context)
            return
        }
        // falta 1 minuto para a pausa acabar: dois toques leves e um aviso discreto
        if (intent.getBooleanExtra("warn", false)) {
            val t = Store.lastTimer(context)?.let { runCatching { JSONObject(it) }.getOrNull() }
            if (t == null || !t.optBoolean("running") || t.optString("mode", "focus") == "focus") return
            Haptics.warn(context)
            notify(context, "Falta 1 minuto. Foco volta às ${Surfaces.hhmm(t.optLong("endsAt") - Api.skew)}.", quiet = true)
            return
        }
        // a nova fase agendada começou: só atualiza o mostrador, em silêncio (pode ser meia-noite)
        if (intent.getBooleanExtra("phase", false)) {
            Surfaces.update(context, Store.lastTimer(context)?.let { runCatching { JSONObject(it) }.getOrNull() }, Store.lastTask(context))
            return
        }
        val mode = intent.getStringExtra("mode") ?: "focus"
        Haptics.end(context, mode)
        notify(context, if (mode == "focus") "Pomodoro concluído. Hora da pausa." else "Pausa encerrada. Bora focar.")
        val pending = goAsync()
        CoroutineScope(Dispatchers.IO).launch {
            var shown: JSONObject? = null
            try {
                val token = Store.token(context) ?: return@launch
                runCatching { Api.flush() } // se a internet voltou, envia o que ficou guardado
                val local = Store.lastTimer(context)?.let { runCatching { JSONObject(it) }.getOrNull() }
                // com gravações ainda na fila (sem rede), o timer local é o mais novo
                val t = if (Api.hasPending()) local
                    else runCatching { Api.get(token, Logic.C_ROOT, "timer")["timer"] }.getOrNull() ?: local
                shown = t
                if (t != null && t.optBoolean("running") && Logic.remaining(t) <= 1000L) {
                    val n = Logic.complete(token, t)
                    Store.setLastTimer(context, n.toString())
                    schedule(context, n)
                    shown = n
                }
            } catch (_: Exception) {
            } finally {
                Surfaces.update(context, shown, Store.lastTask(context))
                pending.finish()
            }
        }
    }

    companion object {
        private const val CHANNEL = "capifoco_timer"
        private const val CHANNEL_QUIET = "capifoco_aviso"

        private fun notify(ctx: Context, text: String, quiet: Boolean = false) {
            runCatching {
                val nm = ctx.getSystemService(NotificationManager::class.java)
                if (Build.VERSION.SDK_INT >= 26) {
                    nm.createNotificationChannel(NotificationChannel(CHANNEL, "Timer", NotificationManager.IMPORTANCE_HIGH))
                    // aviso de 1 minuto: sem som e sem vibração do sistema (a vibração é a do app)
                    nm.createNotificationChannel(NotificationChannel(CHANNEL_QUIET, "Falta 1 minuto", NotificationManager.IMPORTANCE_LOW)
                        .apply { setSound(null, null); enableVibration(false) })
                }
                val n = NotificationCompat.Builder(ctx, if (quiet) CHANNEL_QUIET else CHANNEL)
                    .setSmallIcon(R.drawable.ic_stat).setColor(0xFF24926C.toInt())
                    .setContentTitle("CapiFoco")
                    .setContentText(text)
                    .setContentIntent(Surfaces.openApp(ctx))
                    .setAutoCancel(true)
                    .setPriority(if (quiet) NotificationCompat.PRIORITY_LOW else NotificationCompat.PRIORITY_HIGH)
                    .build()
                nm.notify(1, n)
            }
        }

        private fun pi(ctx: Context, code: Int, mode: String, warn: Boolean): PendingIntent =
            PendingIntent.getBroadcast(
                ctx, code,
                Intent(ctx, AlarmReceiver::class.java).putExtra("mode", mode).putExtra("warn", warn),
                PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT
            )

        private fun set(am: AlarmManager, at: Long, p: PendingIntent) {
            runCatching {
                if (Build.VERSION.SDK_INT >= 31 && !am.canScheduleExactAlarms()) {
                    am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p)
                } else {
                    am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, at, p)
                }
            }
        }

        /** agenda o aviso de início da nova fase (startMs no horário do aparelho); 0 cancela */
        fun schedulePhase(ctx: Context, startMs: Long) {
            val am = ctx.getSystemService(AlarmManager::class.java)
            val p = PendingIntent.getBroadcast(ctx, 44, Intent(ctx, AlarmReceiver::class.java).putExtra("phase", true),
                PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
            am.cancel(p)
            if (startMs > System.currentTimeMillis()) set(am, startMs, p)
        }

        /** próxima atualização do anel do atalho em ~1 minuto (alarme que não acorda o relógio) */
        fun scheduleRing(ctx: Context, cancelOnly: Boolean = false) {
            val am = ctx.getSystemService(AlarmManager::class.java)
            val p = PendingIntent.getBroadcast(ctx, 45, Intent(ctx, AlarmReceiver::class.java).putExtra("ring", true),
                PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
            am.cancel(p)
            if (!cancelOnly) runCatching { am.set(AlarmManager.RTC, System.currentTimeMillis() + 60_000L, p) }
        }

        /** agenda (ou cancela) o aviso de fim e o de 1 minuto conforme o timer */
        fun schedule(ctx: Context, t: JSONObject) {
            val am = ctx.getSystemService(AlarmManager::class.java)
            val mode = t.optString("mode", "focus")
            val end = pi(ctx, 42, mode, false)
            val warn = pi(ctx, 43, mode, true)
            am.cancel(end); am.cancel(warn)
            if (!t.optBoolean("running")) { scheduleRing(ctx, cancelOnly = true); return }
            val at = t.optLong("endsAt") - Api.skew
            val nowMs = System.currentTimeMillis()
            if (at <= nowMs) return
            set(am, at, end)
            scheduleRing(ctx)
            // aviso de 1 minuto só nas pausas (no foco, nada de aviso antes: não tira a concentração)
            if (mode != "focus" && at - 60_000L > nowMs + 5_000L) set(am, at - 60_000L, warn)
        }
    }
}
