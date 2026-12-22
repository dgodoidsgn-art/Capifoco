package app.capifoco.phone

import android.Manifest
import android.annotation.SuppressLint
import android.app.AlarmManager
import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.appwidget.AppWidgetManager
import android.appwidget.AppWidgetProvider
import android.content.BroadcastReceiver
import android.content.ComponentName
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.content.pm.ServiceInfo
import android.os.Build
import android.os.IBinder
import android.os.SystemClock
import android.service.quicksettings.Tile
import android.service.quicksettings.TileService
import android.widget.RemoteViews
import org.json.JSONObject

/** preferências do app no celular */
object Prefs {
    private fun p(ctx: Context) = ctx.getSharedPreferences("capifoco_app", Context.MODE_PRIVATE)
    fun dnd(ctx: Context) = p(ctx).getBoolean("dnd", false)
    fun setDnd(ctx: Context, on: Boolean) = p(ctx).edit().putBoolean("dnd", on).apply()
    fun state(ctx: Context): JSONObject? = p(ctx).getString("state", null)?.let { runCatching { JSONObject(it) }.getOrNull() }
    fun setState(ctx: Context, j: JSONObject) = p(ctx).edit().putString("state", j.toString()).apply()
    fun dndOn(ctx: Context) = p(ctx).getBoolean("dndOn", false)
    fun setDndOn(ctx: Context, on: Boolean) = p(ctx).edit().putBoolean("dndOn", on).apply()
}

/** o estado do timer que o app manda (o mesmo formato do programa de Windows) */
data class TState(val mode: String, val label: String, val running: Boolean, val left: Long, val duration: Long, val task: String, val up: Boolean, val at: Long) {
    /** fim da etapa (pomodoro) ou início do Flow, em relógio de parede */
    val endsAt: Long get() = at + left
    val startedAt: Long get() = at - left
    val isFocus: Boolean get() = up || mode == "focus"
    /** vale mostrar? (rodando, ou pausado no meio) */
    val active: Boolean get() = running || (up && left > 0) || (!up && left in 1000 until duration - 1000)
    companion object {
        fun of(j: JSONObject?): TState? {
            j ?: return null
            return TState(j.optString("mode", "focus"), j.optString("label", "Foco"), j.optBoolean("running"), j.optLong("left"),
                j.optLong("duration", 1L).coerceAtLeast(1L), j.optString("task", ""), j.optBoolean("up"), j.optLong("at", System.currentTimeMillis()))
        }
    }
}

object Timer {
    // v2: importância padrão (sem som) para o sistema poder levar o timer à ilha do topo
    const val CH_RUN = "timer_v2"
    const val CH_END = "fim"
    const val NOTIF = 41
    const val NOTIF_END = 42

    fun channels(ctx: Context) {
        val nm = ctx.getSystemService(NotificationManager::class.java)
        runCatching { nm.deleteNotificationChannel("timer") }
        nm.createNotificationChannel(NotificationChannel(CH_RUN, "Timer em andamento", NotificationManager.IMPORTANCE_DEFAULT).apply {
            description = "O tempo do foco ou da pausa na ilha do topo e na tela de bloqueio"; setShowBadge(false)
            setSound(null, null); enableVibration(false); enableLights(false) })
        nm.createNotificationChannel(NotificationChannel(CH_END, "Fim de foco e de pausa", NotificationManager.IMPORTANCE_HIGH).apply {
            description = "Avisa quando o foco ou a pausa termina"; enableVibration(true); vibrationPattern = longArrayOf(0, 300, 160, 300) })
    }

    private fun cmdPi(ctx: Context, cmd: String, req: Int): PendingIntent =
        PendingIntent.getBroadcast(ctx, req, Intent(ctx, CmdReceiver::class.java).setAction("app.capifoco.CMD").putExtra("cmd", cmd),
            PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
    fun openPi(ctx: Context, cmd: String? = null): PendingIntent =
        PendingIntent.getActivity(ctx, if (cmd == null) 1 else cmd.hashCode(), Intent(ctx, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_NEW_TASK)
            .apply { if (cmd != null) putExtra("cmd", cmd) }, PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)

    fun build(ctx: Context, s: TState): Notification {
        val color = if (s.mode == "focus" || s.up) 0xFF007D5A.toInt() else 0xFF56A074.toInt()
        val title = when { s.up -> "Flow"; else -> s.label } + if (s.running) "" else " · pausado"
        val b = Notification.Builder(ctx, CH_RUN).setSmallIcon(R.drawable.ic_stat).setColor(color).setColorized(false)
            .setContentTitle(title).setContentText(s.task.ifEmpty { if (s.isFocus) "Sem tarefa escolhida" else "Respire, alongue, beba água" })
            .setOngoing(true).setOnlyAlertOnce(true).setCategory(Notification.CATEGORY_STOPWATCH).setContentIntent(openPi(ctx))
            .setVisibility(Notification.VISIBILITY_PUBLIC).setLocalOnly(true)   // o relógio tem o próprio timer: sem notificação repetida no pulso
        if (s.running) {
            b.setUsesChronometer(true).setShowWhen(true)
            if (s.up) b.setWhen(s.startedAt) else { b.setWhen(s.endsAt); b.setChronometerCountDown(true) }
        } else b.setShowWhen(false).setSubText(fmt(s.left))
        if (!s.up) {
            val frac = (1.0 - s.left.toDouble() / s.duration).coerceIn(0.0, 1.0)
            b.setProgress(1000, (frac * 1000).toInt(), false)
        }
        val toggle = Notification.Action.Builder(null, if (s.running) "Pausar" else "Continuar", cmdPi(ctx, "toggle", 11)).build()
        b.addAction(toggle)
        if (s.up) {
            b.addAction(Notification.Action.Builder(null, "Próxima tarefa", cmdPi(ctx, "skip", 12)).build())
            b.addAction(Notification.Action.Builder(null, "Encerrar", cmdPi(ctx, "stop", 13)).build())
        } else if (s.mode == "focus") {
            if (s.task.isNotEmpty()) b.addAction(Notification.Action.Builder(null, "Concluir tarefa", cmdPi(ctx, "done", 14)).build())
        } else b.addAction(Notification.Action.Builder(null, "Pular pausa", cmdPi(ctx, "skip", 15)).build())
        Island.apply(ctx, b, s, title, toggle)
        return b.build()
    }

    fun fmt(ms: Long): String { val s = (ms / 1000).coerceAtLeast(0); return if (s >= 3600) "%d:%02d:%02d".format(s / 3600, (s / 60) % 60, s % 60) else "%02d:%02d".format(s / 60, s % 60) }

    /** chamado a cada mudança do timer no app */
    fun update(ctx: Context, j: JSONObject) {
        j.put("at", System.currentTimeMillis())
        val prev = TState.of(Prefs.state(ctx))
        Prefs.setState(ctx, j)
        val s = TState.of(j) ?: return
        channels(ctx)
        if (prev == null || prev.mode != s.mode || prev.up != s.up || (!prev.running && s.running)) Island.floatNext = true
        if (s.active) TimerService.start(ctx) else TimerService.stop(ctx)
        TimerService.refresh(ctx, s)
        alarm(ctx, s)
        dnd(ctx, s.running && s.isFocus)
        Widget.updateAll(ctx, s)
        CapiTile.refresh(ctx)
        if (prev != null && prev.mode != s.mode && !s.up && !prev.up) ctx.getSystemService(NotificationManager::class.java).cancel(NOTIF_END)
    }

    /** alarme exato no fim da etapa: avisa mesmo com a tela desligada */
    private fun alarm(ctx: Context, s: TState) {
        val am = ctx.getSystemService(AlarmManager::class.java)
        val pi = PendingIntent.getBroadcast(ctx, 77, Intent(ctx, CmdReceiver::class.java).setAction("app.capifoco.END"), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        am.cancel(pi)
        if (!s.running || s.up || s.left < 2000) return
        val can = Build.VERSION.SDK_INT < 31 || am.canScheduleExactAlarms()
        if (can) am.setExactAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, s.endsAt, pi) else am.setAndAllowWhileIdle(AlarmManager.RTC_WAKEUP, s.endsAt, pi)
    }

    /** Não perturbe só durante o foco (se você ligou nos ajustes do celular) */
    private fun dnd(ctx: Context, focus: Boolean) {
        val nm = ctx.getSystemService(NotificationManager::class.java)
        if (!Prefs.dnd(ctx) || !nm.isNotificationPolicyAccessGranted) return
        runCatching {
            if (focus && !Prefs.dndOn(ctx)) { nm.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_PRIORITY); Prefs.setDndOn(ctx, true) }
            else if (!focus && Prefs.dndOn(ctx)) { nm.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_ALL); Prefs.setDndOn(ctx, false) }
        }
    }

    @SuppressLint("MissingPermission")
    fun endAlert(ctx: Context) {
        val s = TState.of(Prefs.state(ctx)) ?: return
        if (!s.running || s.up) return
        // o app está aberto na tela: ele mesmo mostra a troca
        if (MainActivity.visible) { Bridge.send(ctx, "tick"); return }
        Bridge.send(ctx, "tick")
        val wasFocus = s.mode == "focus"
        val n = Notification.Builder(ctx, CH_END).setSmallIcon(R.drawable.ic_stat).setColor(0xFF007D5A.toInt())
            .setContentTitle(if (wasFocus) "Foco concluído" else "Pausa encerrada")
            .setContentText(if (wasFocus) "Hora da pausa. Levante e respire." else if (s.task.isNotEmpty()) "Próximo: ${s.task}" else "Hora de voltar ao foco.")
            .setAutoCancel(true).setCategory(Notification.CATEGORY_ALARM).setContentIntent(openPi(ctx))
            .apply { if (!wasFocus) addAction(Notification.Action.Builder(null, "Começar foco", cmdPi(ctx, "start", 16)).build()) }
            .build()
        if (Build.VERSION.SDK_INT < 33 || ctx.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED)
            ctx.getSystemService(NotificationManager::class.java).notify(NOTIF_END, n)
    }
}

/** comandos vindos da notificação, do bloco rápido e do alarme */
class CmdReceiver : BroadcastReceiver() {
    override fun onReceive(ctx: Context, i: Intent) {
        when (i.action) {
            "app.capifoco.END" -> Timer.endAlert(ctx)
            else -> i.getStringExtra("cmd")?.let { Bridge.send(ctx, it) }
        }
    }
}

/** mantém o app vivo enquanto o timer roda (o som de foco e a contagem não param com a tela desligada) */
class TimerService : Service() {
    override fun onBind(intent: Intent?): IBinder? = null
    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        Timer.channels(this)
        val s = TState.of(Prefs.state(this)) ?: TState("focus", "Foco", false, 0, 1, "", false, System.currentTimeMillis())
        val n = Timer.build(this, s)
        if (Build.VERSION.SDK_INT >= 34) startForeground(Timer.NOTIF, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE)
        else startForeground(Timer.NOTIF, n)
        return START_NOT_STICKY
    }
    companion object {
        var running = false
        fun start(ctx: Context) {
            if (running) return
            runCatching { ctx.startForegroundService(Intent(ctx, TimerService::class.java)); running = true }
        }
        fun stop(ctx: Context) { if (!running) return; running = false; ctx.stopService(Intent(ctx, TimerService::class.java)) }
        @SuppressLint("MissingPermission")
        fun refresh(ctx: Context, s: TState) {
            val nm = ctx.getSystemService(NotificationManager::class.java)
            if (!s.active) { nm.cancel(Timer.NOTIF); return }
            if (Build.VERSION.SDK_INT < 33 || ctx.checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) == PackageManager.PERMISSION_GRANTED)
                nm.notify(Timer.NOTIF, Timer.build(ctx, s))
        }
    }
}

/** bloco nas configurações rápidas: toque = play/pausa */
class CapiTile : TileService() {
    override fun onStartListening() { paint() }
    private fun paint() {
        val t = qsTile ?: return
        val s = TState.of(Prefs.state(this))
        t.state = if (s?.running == true) Tile.STATE_ACTIVE else Tile.STATE_INACTIVE
        t.label = if (s?.up == true) "Flow" else "CapiFoco"
        if (Build.VERSION.SDK_INT >= 29) t.subtitle = when { s == null -> "Toque para focar"; s.running && s.up -> "Em flow"; s.running -> s.label; s.active -> "Pausado"; else -> "Toque para focar" }
        t.updateTile()
    }
    @SuppressLint("StartActivityAndCollapseDeprecated")
    override fun onClick() {
        if (MainActivity.alive) { Bridge.send(this, "toggle"); paint(); return }
        // app fechado: abre já iniciando
        val pi = Timer.openPi(this, "start")
        if (Build.VERSION.SDK_INT >= 34) startActivityAndCollapse(pi)
        else @Suppress("DEPRECATION") startActivityAndCollapse(Intent(this, MainActivity::class.java).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK).putExtra("cmd", "start"))
    }
    companion object {
        fun refresh(ctx: Context) { runCatching { requestListeningState(ctx, ComponentName(ctx, CapiTile::class.java)) } }
    }
}

/** widget da tela inicial: o tempo andando sozinho (cronômetro do sistema) */
class Widget : AppWidgetProvider() {
    override fun onUpdate(ctx: Context, mgr: AppWidgetManager, ids: IntArray) { updateAll(ctx, TState.of(Prefs.state(ctx))) }
    companion object {
        fun updateAll(ctx: Context, s: TState?) {
            val mgr = AppWidgetManager.getInstance(ctx)
            val ids = mgr.getAppWidgetIds(ComponentName(ctx, Widget::class.java)); if (ids.isEmpty()) return
            val v = RemoteViews(ctx.packageName, R.layout.widget_timer)
            v.setOnClickPendingIntent(R.id.w_root, Timer.openPi(ctx))
            v.setOnClickPendingIntent(R.id.w_play, PendingIntent.getBroadcast(ctx, 21, Intent(ctx, CmdReceiver::class.java).setAction("app.capifoco.CMD").putExtra("cmd", "toggle"), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT))
            if (s == null || !s.active) {
                v.setTextViewText(R.id.w_mode, "CapiFoco"); v.setTextViewText(R.id.w_task, "Toque ▶ para focar")
                v.setChronometer(R.id.w_time, SystemClock.elapsedRealtime(), "50:00", false)
                v.setImageViewResource(R.id.w_play, R.drawable.ic_play)
            } else {
                val elapsedBase = SystemClock.elapsedRealtime() - (System.currentTimeMillis() - (if (s.up) s.startedAt else s.endsAt))
                v.setTextViewText(R.id.w_mode, if (s.up) "Flow" else s.label)
                v.setTextViewText(R.id.w_task, s.task.ifEmpty { if (s.isFocus) "Sem tarefa" else "Pausa" })
                if (s.running) {
                    v.setChronometer(R.id.w_time, elapsedBase, null, true)
                    v.setChronometerCountDown(R.id.w_time, !s.up)
                } else v.setChronometer(R.id.w_time, SystemClock.elapsedRealtime(), Timer.fmt(s.left), false)
                v.setImageViewResource(R.id.w_play, if (s.running) R.drawable.ic_pause else R.drawable.ic_play)
            }
            mgr.updateAppWidget(ids, v)
        }
    }
}


/**
 * Ilha do topo com o timer:
 * - Android 16+: pede ao sistema para "promover" a notificação (Live Update), que vira o chip/ilha
 *   na barra de status (é por onde o HyperOS 3/4 e outros fabricantes desenham a ilha);
 * - Xiaomi/Redmi/POCO: também manda o modelo de "notificação em foco / Super Island" (miui.focus.param),
 *   com o relógio contando sozinho no sistema (sem acordar o app a cada segundo).
 * Se o aparelho não suportar, o sistema simplesmente ignora e fica a notificação normal.
 */
object Island {
    private const val PIC = "miui.focus.pic_capi"
    private const val ACT = "miui.focus.action_toggle"
    @Volatile var floatNext = true     // a ilha "salta" só quando o timer começa ou troca de etapa
    private var seq = 0L

    private fun xiaomi(): Boolean {
        val m = (Build.MANUFACTURER + " " + Build.BRAND).lowercase()
        return m.contains("xiaomi") || m.contains("redmi") || m.contains("poco")
    }

    private fun hhmm(ms: Long): String = java.text.SimpleDateFormat("HH:mm", java.util.Locale.getDefault()).format(java.util.Date(ms))

    fun apply(ctx: Context, b: Notification.Builder, s: TState, title: String, toggle: Notification.Action) {
        // Android 16: Live Update (as duas chaves já são lidas pelo sistema na versão 36)
        if (Build.VERSION.SDK_INT >= 36) runCatching {
            b.extras.putBoolean("android.requestPromotedOngoing", true)
            if (!s.running) b.extras.putCharSequence("android.shortCriticalText", "Pausado")
        }
        if (!xiaomi()) return
        runCatching {
            val now = System.currentTimeMillis()
            val focus = s.mode == "focus" || s.up
            val accent = if (focus) "#22A67D" else "#7CC79A"
            val name = when { s.up -> "Flow"; focus -> "Foco"; else -> "Pausa" }
            val task = s.task.ifEmpty { if (focus) "Foco" else "Pausa" }
            val status = if (!s.running) "Pausado" else if (s.up) "Focando" else if (focus) "Focando" else "Na pausa"
            val timer = org.json.JSONObject().apply {
                if (s.up) {
                    put("timerType", if (s.running) 1 else 2); put("timerWhen", s.startedAt); put("timerTotal", 0L)
                } else {
                    put("timerType", if (s.running) -1 else -2); put("timerWhen", s.endsAt); put("timerTotal", s.duration)
                }
                put("timerSystemCurrent", now); put("timerCurrent", now)
            }
            val pic = org.json.JSONObject().put("type", 1).put("pic", PIC).put("picDark", PIC)
            val left = (s.left / 1000).coerceAtLeast(0)
            val digit = if (left >= 3600) "%d:%02d:%02d".format(left / 3600, (left / 60) % 60, left % 60) else "%02d:%02d".format(left / 60, left % 60)
            val base = org.json.JSONObject()
                .put("type", 2).put("title", if (task.length > 24) task.take(23) + "…" else task).put("subTitle", status)
                .put("content", when { s.up -> "Flow · cada 50 min vira um foco"; s.running -> (if (focus) "termina às " else "volta às ") + hhmm(s.endsAt); else -> "faltam $digit" })
                .put("colorTitle", accent).put("colorTitleDark", accent).put("showDivider", false).put("timerInfo", timer)
            val island = org.json.JSONObject()
                .put("islandProperty", 1).put("islandPriority", 1).put("islandOrder", false).put("expandedTime", 30)
                .put("islandTimeout", if (s.up || !s.running) 43200 else ((s.left / 1000) + 300).coerceIn(60, 43200))
                .put("highlightColor", accent)
                .put("bigIslandArea", org.json.JSONObject()
                    .put("imageTextInfoLeft", org.json.JSONObject().put("type", 1).put("picInfo", pic)
                        .put("textInfo", org.json.JSONObject().put("title", name).put("content", status).put("showHighlightColor", true).put("narrowFont", false)))
                    .put("sameWidthDigitInfo", org.json.JSONObject().put("digit", digit).put("timerInfo", timer)
                        .put("content", if (s.up) "focado" else "restam").put("showHighlightColor", true).put("narrowFont", false)))
                .put("smallIslandArea", org.json.JSONObject().put("picInfo", pic))
            val fl = floatNext && s.running
            val p2 = org.json.JSONObject()
                .put("protocol", 1).put("business", "pomodoro").put("scene", "template_v2")
                .put("ticker", "$name · $task").put("tickerPic", PIC).put("tickerPicDark", PIC)
                .put("aodTitle", "$name · " + (if (s.running && !s.up) "até " + hhmm(s.endsAt) else status)).put("aodPic", PIC)
                .put("updatable", true).put("reopen", "close").put("enableFloat", fl).put("islandFirstFloat", fl)
                .put("filterWhenNoPermission", false).put("isShowNotification", true)
                .put("sequence", ++seq + now / 1000).put("timeout", if (s.up || !s.running) 720 else ((s.left / 60000) + 5).coerceIn(5, 720))
                .put("content", base.optString("content")).put("baseInfo", base).put("picInfo", pic)
                .put("actions", org.json.JSONArray().put(org.json.JSONObject().put("type", 0).put("action", ACT)
                    .put("actionTitleColor", "#FFFFFF").put("actionTitleColorDark", "#FFFFFF").put("actionBgColor", accent).put("actionBgColorDark", accent)))
                .put("param_island", island)
            if (fl) floatNext = false
            val ex = android.os.Bundle()
            ex.putString("miui.focus.param", org.json.JSONObject().put("param_v2", p2).toString())
            ex.putBundle("miui.focus.pics", android.os.Bundle().apply { putParcelable(PIC, android.graphics.drawable.Icon.createWithResource(ctx, R.drawable.ic_stat)) })
            ex.putBundle("miui.focus.actions", android.os.Bundle().apply { putParcelable(ACT, toggle) })
            b.addExtras(ex)
        }
    }
}
