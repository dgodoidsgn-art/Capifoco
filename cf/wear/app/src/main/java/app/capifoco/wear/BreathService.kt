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
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.core.app.NotificationCompat
import androidx.wear.ongoing.OngoingActivity
import androidx.wear.ongoing.Status
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.Job
import kotlinx.coroutines.SupervisorJob
import kotlinx.coroutines.cancel
import kotlinx.coroutines.delay
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import org.json.JSONArray
import org.json.JSONObject

/**
 * Estado da sessão de Wim Hof. Fica fora da tela: a sessão continua mesmo se você sair do app
 * (deslizar, botão, outro app). A tela só mostra este estado.
 */
object BreathSession {
    val phase = mutableStateOf("setup")          // setup, breath, hold, recover, done
    val round = mutableIntStateOf(0)
    val count = mutableIntStateOf(0)
    val label = mutableStateOf("")
    val inhaling = mutableStateOf(false)
    val holdT0 = mutableLongStateOf(0L)
    val runId = mutableIntStateOf(0)
    val holds = mutableStateListOf<Int>()
    val hrNow = mutableIntStateOf(0)
    val hrStatus = mutableStateOf<String?>(null)
    val holdMins = mutableStateListOf<Int>()
    val hrAll = mutableListOf<Int>()
    val saveError = mutableStateOf<String?>(null)
    @Volatile var holdSignal: CompletableDeferred<Unit>? = null
    var cfg = Logic.BreathCfg()

    val running: Boolean get() = runId.intValue != 0 && phase.value != "done" && phase.value != "setup"

    fun start(ctx: Context, c: Logic.BreathCfg) {
        cfg = c
        holds.clear(); holdMins.clear(); hrAll.clear(); saveError.value = null
        runId.intValue = (System.currentTimeMillis() % 100000).toInt() + 1
        phase.value = "breath"; round.intValue = 1; count.intValue = 0; label.value = ""
        ctx.startForegroundService(Intent(ctx, BreathService::class.java))
    }

    /** solta a retenção (toque na tela ou botão "Soltar" da notificação) */
    fun release() { holdSignal?.complete(Unit) }

    /** encerra antes do fim: salva as rodadas já feitas */
    fun stop(ctx: Context) {
        if (runId.intValue == 0) return
        ctx.startService(Intent(ctx, BreathService::class.java).setAction(BreathService.STOP))
    }

    /** volta para a tela inicial da respiração (depois do resumo) */
    fun reset() { if (!running) { phase.value = "setup"; runId.intValue = 0 } }

    fun hrJson(): JSONObject? {
        if (hrAll.isEmpty()) return null
        return JSONObject().put("avg", Math.round(hrAll.average()).toInt()).put("min", hrAll.min()).put("max", hrAll.max())
            .put("holds", JSONArray(holdMins.toList()))
    }
}

class BreathService : Service() {
    companion object {
        const val STOP = "app.capifoco.wear.BREATH_STOP"
        const val RELEASE = "app.capifoco.wear.BREATH_RELEASE"
        private const val CH = "cf_breath"
        private const val ID = 32
    }

    private val S = BreathSession
    private val scope = CoroutineScope(SupervisorJob() + Dispatchers.Main)
    private var job: Job? = null
    private var wake: PowerManager.WakeLock? = null
    private var hr: HeartRate? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        when (intent?.action) {
            RELEASE -> { S.release(); return START_NOT_STICKY }
            STOP -> { finish(early = true); return START_NOT_STICKY }
        }
        goForeground()
        if (job == null) job = scope.launch { run() }
        return START_NOT_STICKY
    }

    private fun goForeground() {
        val n = notification()
        val hrOk = HeartRate.allowed(this)
        if (Build.VERSION.SDK_INT >= 34) {
            // com o sensor liberado é "saúde"; sem ele, "uso especial" (respiração guiada)
            val type = if (hrOk) ServiceInfo.FOREGROUND_SERVICE_TYPE_HEALTH else ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE
            runCatching { startForeground(ID, n, type) }
                .onFailure { runCatching { startForeground(ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_SPECIAL_USE) } }
        } else startForeground(ID, n)
    }

    private suspend fun run() {
        val ctx = this
        val c = S.cfg
        val (inMs, exMs) = c.paceMs()
        // mantém o processador acordado durante a sessão (tela pode apagar)
        wake = getSystemService(PowerManager::class.java)
            .newWakeLock(PowerManager.PARTIAL_WAKE_LOCK, "capifoco:breath").apply { acquire(60 * 60 * 1000L) }
        if (HeartRate.allowed(ctx)) {
            hr = HeartRate(ctx, onStatus = { S.hrStatus.value = it }) { bpm ->
                S.hrNow.intValue = bpm
                if (S.runId.intValue != 0) S.hrAll.add(bpm)
                if (S.phase.value == "hold") {
                    val i = S.holdMins.lastIndex
                    if (i >= 0) S.holdMins[i] = if (S.holdMins[i] == 0) bpm else minOf(S.holdMins[i], bpm)
                }
            }.also { it.start() }
        }
        connectLive()
        val beat = scope.launch { while (isActive) { delay(4000); mirror(); if (Live.connected) Live.heartbeat() else connectLive() } }
        try {
            for (r in 1..c.rounds) {
                S.round.intValue = r; S.phase.value = "breath"
                for (i in 1..c.breaths) {
                    S.count.intValue = i; S.inhaling.value = true
                    S.label.value = when { i == c.breaths -> "Última"; i >= c.breaths - 2 -> "Quase lá"; else -> "Inspire" }
                    if (i == c.breaths) Haptics.lastBreath(ctx) else Haptics.inhale(ctx)
                    step(); delay(inMs)
                    S.inhaling.value = false; S.label.value = "Solte"
                    Haptics.exhale(ctx)
                    step(); delay(exMs)
                }
                S.phase.value = "hold"; S.label.value = "Segure"
                Haptics.holdStart(ctx)
                S.holdT0.longValue = System.currentTimeMillis(); S.holdMins.add(0)
                val sig = CompletableDeferred<Unit>(); S.holdSignal = sig
                step()
                sig.await(); S.holdSignal = null
                S.holds.add(((System.currentTimeMillis() - S.holdT0.longValue) / 1000).toInt())
                S.phase.value = "recover"; S.label.value = "Inspire e segure"; S.inhaling.value = true
                Haptics.recover(ctx)
                for (s in c.recover downTo 1) { S.count.intValue = s; step(); delay(1000) }
                S.label.value = "Solte"; S.inhaling.value = false; S.count.intValue = 0
                Haptics.release(ctx)
                step(); delay(2000)
            }
            Haptics.done(ctx)
            finish(early = false)
        } finally {
            beat.cancel()
        }
    }

    /** um passo novo: atualiza a notificação e o espelho do PC */
    private fun step() { mirror(); runCatching { getSystemService(NotificationManager::class.java).notify(ID, notification()) } }

    private fun finish(early: Boolean) {
        if (S.runId.intValue == 0) { stopSelf(); return }
        job?.cancel(); job = null
        val h = S.holds.toList()
        if (h.isNotEmpty() || !early) {
            S.phase.value = "done"
            mirror("done")
            val hj = S.hrJson()
            val tk = Store.token(this)
            if (tk != null && h.isNotEmpty()) CoroutineScope(Dispatchers.IO).launch {
                try { Logic.saveBreath(tk, h, S.cfg, hj) } catch (e: Exception) { S.saveError.value = "Não consegui salvar a respiração" }
            }
        } else {
            mirror("stop")
            S.phase.value = "setup"; S.runId.intValue = 0
        }
        S.holdSignal = null
        cleanup()
        stopForeground(STOP_FOREGROUND_REMOVE)
        stopSelf()
    }

    private fun cleanup() {
        hr?.stop(); hr = null
        runCatching { if (wake?.isHeld == true) wake?.release() }
        wake = null
    }

    override fun onDestroy() {
        job?.cancel()
        cleanup()
        scope.cancel()
        super.onDestroy()
    }

    // ---------- espelho ao vivo no site/PC ----------
    private fun connectLive() {
        if (Live.connected) return
        val ch = Store.liveChannel(this)
        if (ch != null) { Live.connect(ch); return }
        val tk = Store.token(this) ?: return
        scope.launch(Dispatchers.IO) {
            val c = runCatching { Api.get(tk, Logic.C_ROOT, "live")["live"]?.optString("ch") }.getOrNull()?.takeIf { it.isNotEmpty() }
            if (c != null) { Store.setLiveChannel(this@BreathService, c); Live.connect(c) }
        }
    }

    private fun mirror(ph: String = S.phase.value) {
        if (S.runId.intValue == 0) return
        val p = JSONObject().put("sid", S.runId.intValue).put("ph", ph).put("r", S.round.intValue).put("R", S.cfg.rounds)
            .put("n", S.count.intValue).put("N", S.cfg.breaths).put("inh", S.inhaling.value)
            .put("inMs", S.cfg.paceMs().first).put("exMs", S.cfg.paceMs().second).put("rec", S.cfg.recover)
            .put("hr", if (S.hrStatus.value == null) S.hrNow.intValue else 0)
            .put("holds", JSONArray(S.holds.toList()))
            .put("el", if (ph == "hold") System.currentTimeMillis() - S.holdT0.longValue else 0L)
        Live.send("breath", p)
    }

    // ---------- notificação + atividade em andamento (ícone no mostrador para voltar) ----------
    private fun notification(): Notification {
        val nm = getSystemService(NotificationManager::class.java)
        if (nm.getNotificationChannel(CH) == null)
            nm.createNotificationChannel(NotificationChannel(CH, "Respiração", NotificationManager.IMPORTANCE_LOW).apply { setSound(null, null); enableVibration(false) })
        val open = PendingIntent.getActivity(this, 40, Intent(this, MainActivity::class.java).putExtra(MainActivity.EXTRA_PAGE, 1)
            .addFlags(Intent.FLAG_ACTIVITY_SINGLE_TOP or Intent.FLAG_ACTIVITY_CLEAR_TOP), PendingIntent.FLAG_IMMUTABLE or PendingIntent.FLAG_UPDATE_CURRENT)
        val stop = PendingIntent.getService(this, 41, Intent(this, BreathService::class.java).setAction(STOP), PendingIntent.FLAG_IMMUTABLE)
        val text = when (S.phase.value) {
            "breath" -> "Rodada ${S.round.intValue} de ${S.cfg.rounds} · respiração ${S.count.intValue} de ${S.cfg.breaths}"
            "hold" -> "Rodada ${S.round.intValue} de ${S.cfg.rounds} · segurando"
            "recover" -> "Rodada ${S.round.intValue} de ${S.cfg.rounds} · recuperação"
            else -> "Wim Hof"
        }
        val b = NotificationCompat.Builder(this, CH)
            .setSmallIcon(R.drawable.ic_stat)
            .setContentTitle("Respiração Wim Hof")
            .setContentText(text)
            .setOngoing(true).setOnlyAlertOnce(true).setSilent(true)
            .setCategory(NotificationCompat.CATEGORY_WORKOUT)
            .setColor(0xFF24926C.toInt())
            .setContentIntent(open)
        if (S.phase.value == "hold") {
            val rel = PendingIntent.getService(this, 42, Intent(this, BreathService::class.java).setAction(RELEASE), PendingIntent.FLAG_IMMUTABLE)
            b.addAction(0, "Soltar", rel)
        }
        b.addAction(0, "Encerrar", stop)
        runCatching {
            OngoingActivity.Builder(this, ID, b)
                .setStaticIcon(R.drawable.ic_stat)
                .setTouchIntent(open)
                .setStatus(Status.Builder().addTemplate(text).build())
                .build().apply(this)
        }
        return b.build()
    }
}
