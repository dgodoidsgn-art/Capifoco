package app.capifoco.wear

import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import androidx.core.app.NotificationCompat
import androidx.wear.ongoing.OngoingActivity
import androidx.wear.ongoing.Status
import androidx.wear.tiles.TileService
import androidx.wear.watchface.complications.datasource.ComplicationDataSourceUpdateRequester
import org.json.JSONObject
import java.util.Calendar
import java.util.Locale

/**
 * Tudo o que mostra o timer fora do app: Tile, complicação do mostrador
 * e o ícone de "em andamento" (Ongoing Activity) enquanto o timer corre.
 */
object Surfaces {
    private const val CH = "capifoco_running"
    private const val ID = 7

    fun label(mode: String) = when (mode) { "short" -> "Pausa"; "long" -> "Pausa longa"; else -> "Foco" }

    fun hhmm(ms: Long): String {
        val c = Calendar.getInstance(); c.timeInMillis = ms
        return String.format(Locale.US, "%02d:%02d", c.get(Calendar.HOUR_OF_DAY), c.get(Calendar.MINUTE))
    }

    /** abre o app (ou traz para a frente, se já estiver aberto) direto na tela pedida: 0 Foco, 1 Wim Hof, 2 Nova fase */
    fun openApp(ctx: Context, page: Int = 0): PendingIntent {
        // Wear OS 5 (Android 14+): o app autoriza o mostrador a abrir a tela dele ao tocar no complemento.
        // Sem isso, alguns mostradores da Samsung tocam e nada acontece.
        val opts = if (android.os.Build.VERSION.SDK_INT >= 34)
            android.app.ActivityOptions.makeBasic()
                .setPendingIntentCreatorBackgroundActivityStartMode(android.app.ActivityOptions.MODE_BACKGROUND_ACTIVITY_START_ALLOWED)
                .toBundle()
        else null
        return PendingIntent.getActivity(
            ctx, 10 + page,
            Intent(ctx, MainActivity::class.java)
                .putExtra(MainActivity.EXTRA_PAGE, page)
                .addFlags(Intent.FLAG_ACTIVITY_NEW_TASK or Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_REORDER_TO_FRONT),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT,
            opts
        )
    }

    fun update(ctx: Context, t: JSONObject?, taskTitle: String?) {
        runCatching { TileService.getUpdater(ctx).requestUpdate(TimerTileService::class.java) }
        listOf(TimerComplicationService::class.java, RingComplicationService::class.java, PhaseComplicationService::class.java).forEach { c ->
            runCatching { ComplicationDataSourceUpdateRequester.create(ctx, ComponentName(ctx, c)).requestUpdateAll() }
        }
        runCatching { ongoing(ctx, t, taskTitle) }
        Dnd.apply(ctx, t)
    }

    private fun ongoing(ctx: Context, t: JSONObject?, taskTitle: String?) {
        val nm = ctx.getSystemService(NotificationManager::class.java)
        if (t == null || !t.optBoolean("running")) { nm.cancel(ID); return }
        val ch = NotificationChannel(CH, "Timer em andamento", NotificationManager.IMPORTANCE_DEFAULT)
        ch.setSound(null, null); ch.enableVibration(false)
        nm.createNotificationChannel(ch)
        val mode = t.optString("mode", "focus")
        val end = t.optLong("endsAt") - Api.skew
        val open = openApp(ctx)
        val b = NotificationCompat.Builder(ctx, CH)
            .setSmallIcon(R.drawable.ic_stat).setColor(0xFF12A46C.toInt())
            .setContentTitle("${label(mode)} até ${hhmm(end)}")
            .setContentText(taskTitle ?: "CapiFoco")
            .setOngoing(true)
            .setSilent(true)
            .setOnlyAlertOnce(true)
            .setCategory(NotificationCompat.CATEGORY_STOPWATCH)
            .setVisibility(NotificationCompat.VISIBILITY_PUBLIC)
            .setContentIntent(open)
            .setUsesChronometer(true)
            .setChronometerCountDown(true)
            .setWhen(end)
            .setShowWhen(true)
        val status = Status.Builder()
            .addTemplate("#l# até #h#")
            .addPart("l", Status.TextPart(label(mode)))
            .addPart("h", Status.TextPart(hhmm(end)))
            .build()
        OngoingActivity.Builder(ctx, ID, b)
            .setStaticIcon(R.drawable.ic_stat)
            .setTouchIntent(open)
            .setStatus(status)
            .build()
            .apply(ctx)
        nm.notify(ID, b.build())
    }
}
