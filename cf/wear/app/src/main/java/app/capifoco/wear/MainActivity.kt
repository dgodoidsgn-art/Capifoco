package app.capifoco.wear

import android.Manifest
import android.content.pm.PackageManager
import android.os.Build
import android.os.Bundle
import androidx.activity.ComponentActivity
import androidx.activity.compose.BackHandler
import androidx.activity.compose.setContent
import androidx.compose.animation.core.Animatable
import androidx.compose.animation.togetherWith
import androidx.compose.animation.core.tween
import androidx.compose.foundation.Canvas
import androidx.compose.foundation.background
import androidx.compose.foundation.ExperimentalFoundationApi
import androidx.compose.foundation.pager.VerticalPager
import androidx.compose.foundation.pager.rememberPagerState
import androidx.compose.foundation.layout.Arrangement
import androidx.compose.foundation.layout.Box
import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.Row
import androidx.compose.foundation.layout.Spacer
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.height
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.layout.size
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.clickable
import androidx.compose.foundation.combinedClickable
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.verticalScroll
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.State
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateListOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.geometry.Offset
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.graphics.Brush
import androidx.compose.ui.graphics.drawscope.rotate
import androidx.compose.ui.graphics.StrokeCap
import androidx.compose.ui.graphics.StrokeJoin
import androidx.compose.ui.graphics.drawscope.Stroke
import androidx.compose.ui.graphics.drawscope.scale
import androidx.compose.ui.graphics.vector.PathParser
import androidx.compose.runtime.DisposableEffect
import androidx.lifecycle.LifecycleEventObserver
import android.os.PowerManager
import kotlinx.coroutines.CoroutineScope
import kotlinx.coroutines.Dispatchers
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.lifecycle.Lifecycle
import androidx.lifecycle.lifecycleScope
import androidx.lifecycle.repeatOnLifecycle
import androidx.wear.compose.foundation.lazy.ScalingLazyColumn
import androidx.wear.compose.foundation.lazy.items
import androidx.wear.compose.foundation.lazy.rememberScalingLazyListState
import androidx.wear.compose.material.Button
import androidx.wear.compose.material.ButtonDefaults
import androidx.wear.compose.material.Chip
import androidx.wear.compose.material.ChipDefaults
import androidx.wear.compose.material.CircularProgressIndicator
import androidx.wear.compose.material.MaterialTheme
import androidx.wear.compose.material.Typography
import androidx.compose.ui.text.font.Font
import androidx.compose.ui.text.font.FontFamily
import androidx.wear.compose.material.Text
import androidx.wear.compose.material.TimeText
import androidx.wear.tiles.TileService
import android.view.WindowManager
import androidx.wear.ambient.AmbientLifecycleObserver
import androidx.compose.foundation.layout.offset
import androidx.compose.foundation.focusable
import androidx.compose.ui.focus.FocusRequester
import androidx.compose.ui.focus.focusRequester
import androidx.compose.ui.input.rotary.onRotaryScrollEvent
import kotlinx.coroutines.CompletableDeferred
import kotlinx.coroutines.channels.Channel
import kotlinx.coroutines.async
import kotlinx.coroutines.delay
import kotlinx.coroutines.withTimeoutOrNull
import kotlinx.coroutines.isActive
import kotlinx.coroutines.launch
import org.json.JSONObject

import androidx.compose.animation.core.RepeatMode
import androidx.compose.animation.core.animateFloat
import androidx.compose.animation.core.infiniteRepeatable
import androidx.compose.animation.core.rememberInfiniteTransition
import androidx.compose.foundation.border
import androidx.compose.foundation.layout.widthIn
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.ui.geometry.CornerRadius
import androidx.compose.ui.geometry.Size
import androidx.compose.ui.graphics.Path
import androidx.compose.ui.text.SpanStyle
import androidx.compose.ui.text.buildAnnotatedString
import androidx.compose.ui.text.withStyle
import androidx.compose.ui.text.style.TextDecoration
import androidx.compose.ui.unit.Dp

// v25 · verde jade sobre o preto (OLED), no mesmo desenho do relógio do PC: disco escuro, 12 marcas, arco que esvazia
// visual do app novo: preto puro (AMOLED), verde no foco, azul nas pausas e na retenção, letra Poppins
private val BG = Color(0xFF000000)
private val DIAL = Color(0xFF0B0B0C)
private val TRACK = Color(0xFF1C1C20)
private val POPPINS = FontFamily(
    Font(R.font.poppins_regular, FontWeight.Normal),
    Font(R.font.poppins_medium, FontWeight.Medium),
    Font(R.font.poppins_semibold, FontWeight.SemiBold),
    Font(R.font.poppins_semibold, FontWeight.Bold)
)
private val INTER = POPPINS
private val INK = Color(0xFFF3F4F6)
private val MUTED = Color(0xFF8D929E)

/** dia da fase pelo calendário: o dia em que começou é o Dia 1 e vira à meia-noite */
private fun phaseDay(startMs: Long, nowMs: Long): Long {
    val z = java.time.ZoneId.systemDefault()
    val a = java.time.Instant.ofEpochMilli(startMs).atZone(z).toLocalDate()
    val b = java.time.Instant.ofEpochMilli(nowMs).atZone(z).toLocalDate()
    return maxOf(1L, java.time.temporal.ChronoUnit.DAYS.between(a, b) + 1)
}
// foco em verde, pausas em azul (igual ao app)
private fun modeColor(m: String) = when (m) { "short" -> CY; "long" -> CY; else -> BRAND }
private val CY = Color(0xFF9DBBFF)
private val VIOLET = Color(0xFF0B8457)
private val BRAND = Color(0xFF12A46C)
private val LILAC = Color(0xFF7CE3B6)
private val SURF = Color(0xFF161618)
private val SURF2 = Color(0xFF222226)
private fun gradOf(c: Color): Brush = when (c) {
    BRAND -> Brush.linearGradient(listOf(Color(0xFF3ED598), VIOLET))
    CY -> Brush.linearGradient(listOf(CY, Color(0xFF2F5FD0)))
    else -> Brush.linearGradient(listOf(androidx.compose.ui.graphics.lerp(c, Color.White, .15f), c))
}
private fun modeLabel(m: String) = when (m) { "short" -> "Pausa"; "long" -> "Pausa longa"; else -> "Foco" }

class MainActivity : ComponentActivity() {
    private var timer by mutableStateOf<JSONObject?>(null)
    private var tasks by mutableStateOf<Map<String, JSONObject>>(emptyMap())
    private var settings by mutableStateOf(Logic.Settings())
    private var today by mutableStateOf<JSONObject?>(null)
    private var token by mutableStateOf<String?>(null)
    private var error by mutableStateOf<String?>(null)
    private var busy by mutableStateOf(false)
    private var breathCfg by mutableStateOf(Logic.BreathCfg())
    private var breathPat by mutableStateOf(Logic.Pat())
    private var phase by mutableStateOf<JSONObject?>(null)
    /** true durante uma sessão de respiração: trava o deslizar entre telas */
    private var breathActive by mutableStateOf(false)
    private var hrAllowed by mutableStateOf(false)
    private var hrAsked = false

    // ---------- modo ambiente (tela sempre ligada, econômica) ----------
    private var ambient by mutableStateOf(false)
    private var ambientTick by mutableLongStateOf(0L)
    private var burnIn = false
    private val ambientWake = Channel<Unit>(Channel.CONFLATED)
    /** tela em que você estava, para voltar ao mesmo lugar ao sair do modo ambiente */
    private var lastPage = 0
    /** tela pedida por um atalho do mostrador (ex.: 1 = Wim Hof); -1 = nenhuma */
    private var jumpPage by mutableIntStateOf(-1)
    /** muda a cada toque no atalho, para trocar de tela mesmo tocando duas vezes no mesmo */
    private var jumpSeq by mutableIntStateOf(0)
    // o botão ▶/❚❚ do bloco (tile) abre o app pedindo para iniciar/pausar
    private var pendingToggle by mutableStateOf(false)

    // ---------- Flow: cronômetro livre (conta para cima; cada 50 min vira um foco) ----------
    private var flowOn by mutableStateOf(false)
    private var flowRun by mutableStateOf(false)
    private var flowT0 by mutableLongStateOf(0L)     // quando começou o trecho rodando agora
    private var flowAcc by mutableLongStateOf(0L)    // tempo dos trechos anteriores
    private var flowLogged by mutableIntStateOf(0)   // blocos de 50 min já salvos
    private var flowSid = ""
    private fun flowPrefs() = getSharedPreferences("capifoco_flow", MODE_PRIVATE)
    private fun flowLoad() {
        val f = flowPrefs()
        flowOn = f.getBoolean("on", false); flowRun = f.getBoolean("run", false)
        flowT0 = f.getLong("t0", 0L); flowAcc = f.getLong("acc", 0L); flowLogged = f.getInt("logged", 0)
        flowSid = f.getString("sid", "") ?: ""
    }
    private fun flowSave() {
        flowPrefs().edit().putBoolean("on", flowOn).putBoolean("run", flowRun).putLong("t0", flowT0)
            .putLong("acc", flowAcc).putInt("logged", flowLogged).putString("sid", flowSid).apply()
    }
    private fun flowElapsed(now: Long = System.currentTimeMillis()): Long = flowAcc + if (flowRun) maxOf(0L, now - flowT0) else 0L
    private fun flowBlockMs(): Long = 60_000L * settings.focus
    private fun flowTask(): String? = timer?.optString("taskId")?.takeIf { it.isNotEmpty() && it != "null" }
    private fun flowToggle() {
        val now = System.currentTimeMillis()
        if (flowRun) { flowAcc += maxOf(0L, now - flowT0); flowRun = false }
        else { if (flowSid.isEmpty()) flowSid = Logic.uid("fl"); flowT0 = now; flowRun = true }
        flowSave()
    }
    /** a cada 50 min completos salva um foco cheio (igual ao PC) */
    private fun flowCheckBlocks() {
        val blocks = (flowElapsed() / flowBlockMs()).toInt()
        val tk = token ?: return
        while (flowLogged < blocks) {
            val n = flowLogged; flowLogged++; flowSave()
            val sid = flowSid + "b" + n; val task = flowTask(); val min = settings.focus.toDouble()
            lifecycleScope.launch { runCatching { Logic.logSession(tk, tasks, sid, min, task, Api.now(), true) }; refresh(full = true) }
            Haptics.taskDone(this)
        }
    }
    /** encerra: o que passou do último bloco (1 min ou mais) entra como foco parcial */
    private fun flowStop() {
        flowCheckBlocks()
        val rest = flowElapsed() - flowLogged * flowBlockMs()
        val tk = token
        if (tk != null && rest >= 60_000L) {
            val sid = flowSid + "r"; val task = flowTask(); val min = Math.round(rest / 6000.0) / 10.0
            lifecycleScope.launch { runCatching { Logic.logSession(tk, tasks, sid, min, task, Api.now(), false) }; refresh(full = true) }
        }
        flowRun = false; flowAcc = 0L; flowT0 = 0L; flowLogged = 0; flowSid = ""; flowSave()
    }

    companion object {
        const val EXTRA_PAGE = "page"
    }

    private fun readPage(intent: android.content.Intent?) {
        val p = intent?.getIntExtra(EXTRA_PAGE, -1) ?: -1
        if (p in 0..3) { lastPage = p; jumpPage = p; jumpSeq++ }
        intent?.removeExtra(EXTRA_PAGE)
        when (intent?.getStringExtra("tile")) {
            "toggle" -> { pendingToggle = true; lastPage = 0; jumpPage = 0; jumpSeq++ }
            "breath" -> { lastPage = 1; jumpPage = 1; jumpSeq++ }
            "phase", "train" -> { lastPage = 2; jumpPage = 2; jumpSeq++ }
        }
        intent?.removeExtra("tile")
        // respiração rodando no fundo: ao voltar para o app, abre direto nela
        if (BreathSession.running) { lastPage = 1; jumpPage = 1; jumpSeq++ }
    }
    private val ambientObserver = AmbientLifecycleObserver(this, object : AmbientLifecycleObserver.AmbientLifecycleCallback {
        override fun onEnterAmbient(ambientDetails: AmbientLifecycleObserver.AmbientDetails) {
            burnIn = ambientDetails.burnInProtectionRequired
            ambientTick = System.currentTimeMillis()
            ambient = true
        }
        // o sistema chama mais ou menos uma vez por minuto
        override fun onUpdateAmbient() { ambientTick = System.currentTimeMillis() }
        override fun onExitAmbient() { ambient = false; ambientWake.trySend(Unit) }
    })

    override fun onRequestPermissionsResult(requestCode: Int, permissions: Array<String>, grantResults: IntArray) {
        super.onRequestPermissionsResult(requestCode, permissions, grantResults)
        hrAllowed = HeartRate.allowed(this)
    }

    /** pede a permissão de batimentos; se o sistema não mostrar mais o pedido, abre os ajustes do app */
    private fun askHeartRate() {
        if (hrAsked && !shouldShowRequestPermissionRationale(Manifest.permission.BODY_SENSORS)) {
            runCatching {
                startActivity(android.content.Intent(android.provider.Settings.ACTION_APPLICATION_DETAILS_SETTINGS,
                    android.net.Uri.fromParts("package", packageName, null)))
            }
        } else {
            hrAsked = true
            requestPermissions(HeartRate.PERMISSIONS, 2)
        }
    }

    override fun onResume() {
        super.onResume()
        hrAllowed = HeartRate.allowed(this)
        wakeFromAmbient()
    }

    // aberto de novo (ex.: tocando no complemento) com o app já na memória
    override fun onNewIntent(intent: android.content.Intent) {
        super.onNewIntent(intent)
        setIntent(intent)
        readPage(intent)
        wakeFromAmbient()
    }

    override fun onStop() {
        super.onStop()
        // saiu da tela: na volta começa sempre na tela normal, nunca presa no modo ambiente
        ambient = false
    }

    /** garante a tela normal ao abrir (o modo ambiente às vezes ficava "preso" e a tela aparecia preta) */
    private fun wakeFromAmbient() {
        val now = runCatching { ambientObserver.isAmbient }.getOrDefault(false)
        if (ambient != now) {
            ambient = now
            if (!now) ambientWake.trySend(Unit)
        }
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        lifecycle.addObserver(ambientObserver)
        flowLoad()
        readPage(intent)
        Api.init(this)
        token = Store.token(this)
        // Firebase fora da linha principal: abrir o app fica instantâneo
        lifecycleScope.launch(Dispatchers.Default) { runCatching { Push.init(this@MainActivity) } }
        Store.lastTimer(this)?.let { runCatching { timer = JSONObject(it) } }
        // abre na hora com o que ficou guardado (tarefas, ajustes e o dia); a rede confirma depois
        runCatching {
            Api.cached(Logic.C_ROOT, "settings")?.get("settings")?.let { settings = Logic.settingsOf(it); breathCfg = Logic.breathOf(it); breathPat = Logic.patOf(it) }
            Api.cached(Logic.C_TASKS)?.let { tasks = it }
            val key = Logic.dayKey(Api.now())
            Api.cached(Logic.C_DAYS, key)?.let { today = it[key] }
        }
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED) {
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1)
        }
        // enquanto o app estiver na tela: ouve o aviso instantâneo do site e, por garantia,
        // confere sozinho (a cada 15 s com o aviso ligado, a cada 10 s sem ele)
        lifecycleScope.launch {
            repeatOnLifecycle(Lifecycle.State.RESUMED) {
                val pings = Channel<Unit>(Channel.CONFLATED)
                Live.onPing = { pings.trySend(Unit) }
                try {
                    var n = 0
                    var pinged = false
                    while (isActive) {
                        // modo ambiente: sem conexão aberta, só confere o timer uma vez por minuto
                        if (ambient) {
                            if (!BreathSession.running) Live.close()
                            withTimeoutOrNull(60_000L) { ambientWake.receive() }
                            if (ambient) runCatching { refresh(full = false) }
                            continue
                        }
                        // acerta o relógio ao abrir e depois a cada ~10 minutos
                        if (n % 40 == 0) runCatching { Api.syncClock() }
                        refresh(full = pinged || n % 5 == 0)
                        ensureLive()
                        if (Live.connected) Live.heartbeat()
                        n++
                        pinged = withTimeoutOrNull(pollGap()) { pings.receive() } != null
                    }
                } finally {
                    Live.onPing = null
                    if (!BreathSession.running) Live.close()
                }
            }
        }
        setContent { MaterialTheme(typography = Typography(defaultFontFamily = POPPINS)) { App() } }
    }

    /**
     * quanto esperar até a próxima conferência com o app aberto.
     * nada muda sozinho numa pausa longa ou com o timer parado: confere bem menos (bateria);
     * qualquer mudança feita no site ou no PC chega na hora pelo aviso instantâneo mesmo assim.
     */
    private fun pollGap(): Long {
        val t = timer
        val base = if (Live.connected) 15_000L else 10_000L
        if (t == null) return base
        val rem = Logic.remaining(t)
        return when {
            // pausa longa rodando: a cada 45 s (o aviso instantâneo precisa de sinal de vida antes de 60 s)
            t.optBoolean("running") && t.optString("mode") == "long" && rem > 120_000L -> 45_000L
            // timer parado: a cada 30 s
            !t.optBoolean("running") -> 30_000L
            // perto do fim de qualquer etapa: confere no segundo certo
            rem in 1L until base -> rem + 300L
            else -> base
        }
    }

    suspend fun ensureLive() {
        val tk = token ?: return
        if (Live.connected || Api.offline) return
        var ch = Store.liveChannel(this)
        if (ch == null) {
            ch = runCatching { Api.get(tk, Logic.C_ROOT, "live")["live"]?.optString("ch") }.getOrNull()?.takeIf { it.isNotEmpty() }
            if (ch != null) Store.setLiveChannel(this, ch)
        }
        if (ch != null) Live.connect(ch)
    }

    private suspend fun refresh(full: Boolean) {
        val tk = token ?: return
        try {
            // primeiro envia o que ficou guardado sem internet; enquanto houver fila, vale o timer local
            val synced = Api.flush()
            val remote = if (synced) {
                try { Api.get(tk, Logic.C_ROOT, "timer")["timer"] } catch (e: java.io.IOException) { null }
            } else null
            // sem internet, segue com o timer que o relógio já tem
            val t = remote ?: timer
            if (t != null) {
                if (t.optBoolean("running") && Logic.remaining(t) <= 0L) {
                    val n = Logic.complete(tk, t); applyTimer(n); Haptics.end(this, t.optString("mode", "focus"))
                } else if (remote != null) applyTimer(remote)
            }
            if (full) {
                // as três buscas ao mesmo tempo (antes uma depois da outra): sem o celular por perto, espera 1 vez, não 3
                val key = Logic.dayKey(Api.now())
                val (sjR, tasksR, dayR) = kotlinx.coroutines.coroutineScope {
                    val a = async { runCatching { Api.get(tk, Logic.C_ROOT, "settings")["settings"] } }
                    val b = async { runCatching { Api.get(tk, Logic.C_TASKS) } }
                    val c = async { runCatching { Api.get(tk, Logic.C_DAYS, key)[key] } }
                    Triple(a.await(), b.await(), c.await())
                }
                sjR.getOrNull()?.let { settings = Logic.settingsOf(it); breathCfg = Logic.breathOf(it); breathPat = Logic.patOf(it) }
                tasksR.getOrNull()?.let { tasks = it }
                if (dayR.isSuccess) today = dayR.getOrNull()
                runCatching { Store.setDayFull(this@MainActivity, key, Logic.fullCount(today, settings)) }
                (sjR.exceptionOrNull() ?: tasksR.exceptionOrNull())?.let { if (it is ApiException) throw it }
                runCatching { Logic.getPhase(tk) }.getOrNull()?.let { phase = it; runCatching { AlarmReceiver.schedulePhase(this@MainActivity, it.optLong("start", 0L) - Api.skew) } }
            }
            error = if (Api.offline) "Sem internet · sincroniza depois" else null
        } catch (e: ApiException) {
            if (e.message?.contains("aparelho_desconectado") == true) { Store.setToken(this, null); token = null }
            else error = "Sem conexão"
        } catch (e: Exception) {
            error = "Sem conexão"
        }
    }

    private fun applyTimer(t: JSONObject) {
        timer = t
        val title = t.optString("taskId").let { tasks[it]?.optString("title") }
        // só mexe em alarmes, complementos, bloco e notificação quando o timer mudou de verdade.
        // (antes isso rodava a cada conferência, de poucos em poucos segundos, e gastava bateria)
        val js = t.toString()
        if (js == Store.lastTimer(this) && title == Store.lastTask(this)) return
        Store.setLastTimer(this, js)
        Store.setLastTask(this, title)
        AlarmReceiver.schedule(this, t)
        Surfaces.update(this, t, title)
    }

    private fun act(block: suspend (String) -> JSONObject?) {
        val tk = token ?: return
        if (busy) return
        busy = true
        lifecycleScope.launch {
            try {
                block(tk)?.let { applyTimer(it) }
                refresh(full = true)
            } catch (e: Exception) {
                error = "Não consegui salvar"
            } finally { busy = false }
        }
    }

    // ---------------- telas ----------------

    @OptIn(ExperimentalFoundationApi::class)
    @Composable
    private fun App() {
        if (ambient && token != null) { AmbientScreen(); return }
        // treino rodando no fundo: ao voltar para o app, abre direto nele
        var screen by remember { mutableStateOf(when (FitSession.mode.value) { "lift" -> "lift"; "run" -> "run"; else -> "timer" }) }
        // quatro telas empilhadas: Foco (Pomodoro ou Flow), Respiração, Nova fase e Relatório
        val pager = rememberPagerState(initialPage = lastPage.coerceIn(0, 3), pageCount = { 4 })
        LaunchedEffect(pager.currentPage) { lastPage = pager.currentPage }
        // aberto por um atalho: vai direto para a tela pedida
        LaunchedEffect(jumpSeq) {
            val p = jumpPage
            if (p >= 0) {
                screen = "timer"
                if (!breathActive && pager.currentPage != p) pager.scrollToPage(p)
                jumpPage = -1
            }
        }
        val scope = rememberCoroutineScope()
        fun go(p: Int) { scope.launch { pager.animateScrollToPage(p) } }
        LaunchedEffect(pendingToggle, timer != null, token) {
            val t = timer
            if (pendingToggle && t != null && token != null) {
                pendingToggle = false
                Haptics.click(this@MainActivity)
                act { tk -> if (t.optBoolean("running")) Logic.pause(tk, t) else Logic.start(tk, t) }
            }
        }
        // coroa/aro giratório troca de tela
        val rotFocus = remember { FocusRequester() }
        var rotAcc by remember { mutableStateOf(0f) }
        // resumo da manhã: uma vez por dia, ao abrir entre 5h e 13h
        var hello by remember { mutableStateOf(Greeting.shouldShow(this@MainActivity)) }
        LaunchedEffect(hello) { if (hello) { delay(5000); hello = false } }
        Box(Modifier.fillMaxSize().background(BG)) {
            when {
                token == null -> PairScreen()
                screen == "liftpick" -> LiftPick(onBack = { screen = "timer" }, onStart = { screen = "lift" })
                screen == "runpick" -> RunPick(onBack = { screen = "timer" }, onStart = { screen = "run" })
                screen == "lift" -> LiftScreen(onExit = { screen = "timer" })
                screen == "run" -> RunScreen(onExit = { screen = "timer" })
                screen == "tasks" -> {
                    BackHandler { screen = "timer" }
                    TaskScreen(onDone = { screen = "timer" })
                }
                else -> {
                    LaunchedEffect(Unit) { runCatching { rotFocus.requestFocus() } }
                    VerticalPager(state = pager, userScrollEnabled = !breathActive,
                        modifier = Modifier.fillMaxSize()
                            .onRotaryScrollEvent { ev ->
                                if (!breathActive) {
                                    rotAcc += ev.verticalScrollPixels
                                    if (kotlin.math.abs(rotAcc) > 80f) {
                                        val dir = if (rotAcc > 0) 1 else -1
                                        rotAcc = 0f
                                        scope.launch { pager.animateScrollToPage((pager.currentPage + dir).coerceIn(0, 3)) }
                                    }
                                }
                                true
                            }
                            .focusRequester(rotFocus).focusable()) { page ->
                        Box(Modifier.fillMaxSize().background(BG)) {
                            when (page) {
                                0 -> TimerScreen(onPick = { screen = "tasks" }, onBreath = { go(1) })
                                1 -> BreathScreen(onExit = { go(0) })
                                2 -> PhaseScreen(onExit = { go(0) })
                                else -> TodayScreen(onTasks = { screen = "tasks" })
                            }
                        }
                    }
                    if (!breathActive) PageDots(pager.currentPage, 4)
                }
            }
            if (hello && token != null && screen == "timer" && !breathActive) GreetingCard { hello = false }
        }
    }

    /** resumo da manhã: tarefas abertas e meta do dia (some sozinho em 5 s ou ao tocar) */
    @Composable
    private fun GreetingCard(onClose: () -> Unit) {
        val open = Logic.sortedOpen(tasks, settings)
        val est = open.sumOf { id -> tasks[id]?.let { maxOf(0, it.optInt("est", 1) - Logic.taskCount(id, it, today)) } ?: 0 }
        Box(Modifier.fillMaxSize().background(BG.copy(alpha = .92f)).clickable { onClose() }, contentAlignment = Alignment.Center) {
            Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.padding(horizontal = 26.dp)) {
                Text("Bom dia!", color = INK, fontSize = 18.sp, fontWeight = FontWeight.SemiBold)
                Spacer(Modifier.height(6.dp))
                Text(
                    if (open.isEmpty()) "Nenhuma tarefa aberta." else "${open.size} ${if (open.size == 1) "tarefa aberta" else "tarefas abertas"} · $est pomodoros",
                    color = MUTED, fontSize = 13.sp, textAlign = TextAlign.Center
                )
                open.firstOrNull()?.let { id ->
                    Spacer(Modifier.height(6.dp))
                    Text("Primeira: " + (tasks[id]?.optString("title") ?: ""), color = INK.copy(alpha = .85f), fontSize = 12.sp, maxLines = 2, overflow = TextOverflow.Ellipsis, textAlign = TextAlign.Center)
                }
            }
        }
    }

    /** modo ambiente: fundo preto, texto fino e pouco brilho; atualiza uma vez por minuto */
    @Composable
    private fun AmbientScreen() {
        val tick = ambientTick
        val gray = Color(0xFF9A9A9A)
        // anda uns pixels a cada minuto para não marcar a tela
        val shifts = listOf(0 to 0, 5 to 3, -4 to 5, 4 to -5, -5 to -3)
        val (dx, dy) = if (burnIn) shifts[((tick / 60_000L) % shifts.size).toInt()] else (0 to 0)
        val nowMs = Api.now()
        Box(Modifier.fillMaxSize().background(Color.Black), contentAlignment = Alignment.Center) {
            Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.offset(dx.dp, dy.dp)) {
                val ph = phase
                val phStart = ph?.optLong("start", 0L) ?: 0L
                val t = timer
                if (lastPage == 2 && phStart > 0L) {
                    // estava na Nova fase: mostra os dias
                    val name = ph?.optString("name")?.takeIf { it.isNotBlank() } ?: "Nova fase"
                    Text(name, color = gray, fontSize = 11.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    if (phStart > nowMs) {
                        val left = (phStart - nowMs) / 60_000L
                        Text("começa em", color = gray, fontSize = 11.sp)
                        Text(if (left >= 1440) "${left / 1440}d ${(left % 1440) / 60}h" else "${left / 60}h${String.format("%02d", left % 60)}",
                            color = Color.White, fontSize = 34.sp, fontWeight = FontWeight.Light)
                    } else {
                        val d = phaseDay(phStart - Api.skew, nowMs - Api.skew)
                        Text("Dia", color = gray, fontSize = 12.sp)
                        Text("$d", color = Color.White, fontSize = 56.sp, fontWeight = FontWeight.Light)
                    }
                } else if (flowOn && flowElapsed() > 0L) {
                    val m = flowElapsed() / 60_000L
                    Text("Flow", color = gray, fontSize = 12.sp, fontWeight = FontWeight.Light)
                    Text(if (m >= 60) "${m / 60}h${String.format("%02d", m % 60)}" else "$m", color = Color.White, fontSize = 56.sp, fontWeight = FontWeight.Light)
                    Text(if (flowRun) "min focando" else "pausado", color = gray, fontSize = 12.sp, fontWeight = FontWeight.Light)
                } else if (t != null) {
                    val mode = t.optString("mode", "focus")
                    val running = t.optBoolean("running")
                    val left = Logic.remaining(t).coerceAtLeast(0L)
                    val mins = (left + 59_999L) / 60_000L
                    Text(Surfaces.label(mode), color = gray, fontSize = 12.sp, fontWeight = FontWeight.Light)
                    if (mins >= 60) {
                        Text("${mins / 60}h${String.format("%02d", mins % 60)}", color = Color.White, fontSize = 50.sp, fontWeight = FontWeight.Light)
                    } else {
                        Text("$mins", color = Color.White, fontSize = 60.sp, fontWeight = FontWeight.Light)
                        Text("min", color = gray, fontSize = 12.sp)
                    }
                    val endTxt = Surfaces.hhmm(t.optLong("endsAt") - Api.skew)
                    Text(if (!running) "pausado" else if (mode != "focus") "volta às $endTxt" else "até $endTxt",
                        color = gray, fontSize = 12.sp, fontWeight = FontWeight.Light)
                } else {
                    Text("CapiFoco", color = gray, fontSize = 14.sp, fontWeight = FontWeight.Light)
                }
            }
        }
    }

    /** pontinhos na lateral direita mostrando em qual tela você está */
    @Composable
    private fun PageDots(current: Int, count: Int) {
        Box(Modifier.fillMaxSize().padding(end = 5.dp), contentAlignment = Alignment.CenterEnd) {
            Column(verticalArrangement = Arrangement.spacedBy(4.dp)) {
                repeat(count) { i ->
                    Box(Modifier.size(if (i == current) 6.dp else 4.dp).clip(CircleShape)
                        .background(if (i == current) INK else MUTED.copy(alpha = .5f)))
                }
            }
        }
    }

    /** Pomodoro | Flow: duas palavras, a escolhida acesa (troca só com tudo parado) */
    @Composable
    private fun ModeSwitch(enabled: Boolean) {
        val ctx = this@MainActivity
        Row(Modifier.clip(CircleShape).background(Color.White.copy(alpha = .06f)).padding(2.dp), verticalAlignment = Alignment.CenterVertically) {
            listOf(false to "Pomodoro", true to "Flow").forEach { (f, name) ->
                val on = flowOn == f
                Text(name, color = if (on) Color.White else MUTED, fontSize = 10.sp, fontWeight = if (on) FontWeight.SemiBold else FontWeight.Medium,
                    modifier = Modifier.clip(CircleShape).background(if (on) Color.White.copy(alpha = .14f) else Color.Transparent)
                        .clickable(enabled = enabled && !on) { Haptics.click(ctx); flowOn = f; flowSave() }
                        .padding(horizontal = 9.dp, vertical = 3.dp))
            }
        }
    }

    @OptIn(ExperimentalFoundationApi::class)
    @Composable
    private fun TimerScreen(onPick: () -> Unit, onBreath: () -> Unit) {
        var nowTick by remember { mutableLongStateOf(Api.now()) }
        LaunchedEffect(Unit) { while (true) { nowTick = Api.now(); delay(1000L - (Api.now() % 1000L) + 5L) } }
        val t = timer
        val mode = t?.optString("mode", "focus") ?: "focus"
        val running = t?.optBoolean("running") == true
        val rem = if (t == null) 0L else maxOf(0L, if (running) t.optLong("endsAt") - nowTick else t.optLong("remaining"))
        val dur = t?.optLong("duration")?.takeIf { it > 0 } ?: 1L
        val secs = Math.ceil(rem / 1000.0).toLong()
        val txt = if (secs >= 3600) String.format("%d:%02d:%02d", secs / 3600, (secs / 60) % 60, secs % 60) else String.format("%02d:%02d", secs / 60, secs % 60)
        val taskId = t?.optString("taskId")?.takeIf { it.isNotEmpty() && it != "null" }
        val taskTitle = taskId?.let { tasks[it]?.optString("title") }
        val col = modeColor(mode)
        var confirmReset by remember { mutableStateOf(false) }
        val ctx = this@MainActivity

        if (confirmReset) {
            // confirmação para não reiniciar (ou encerrar o Flow) sem querer
            val elapsed = if (flowOn) flowElapsed() else t?.let { it.optLong("duration") - rem } ?: 0L
            BackHandler { confirmReset = false }
            Column(Modifier.fillMaxSize().padding(horizontal = 22.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
                Text(if (flowOn) "Encerrar o Flow?" else "Reiniciar o timer?", color = INK, fontSize = 15.sp, fontWeight = FontWeight.SemiBold, textAlign = TextAlign.Center)
                if ((flowOn || mode == "focus") && elapsed >= 60_000L) {
                    Text("Os ${elapsed / 60_000} min já focados ficam salvos.", color = MUTED, fontSize = 11.sp, textAlign = TextAlign.Center)
                }
                Spacer(Modifier.height(12.dp))
                Row(horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                    Button(onClick = { Haptics.click(ctx); confirmReset = false }, modifier = Modifier.size(48.dp),
                        colors = ButtonDefaults.buttonColors(backgroundColor = SURF2)) { Text("✕", fontSize = 18.sp, color = INK) }
                    Button(onClick = {
                        Haptics.click(ctx); confirmReset = false
                        if (flowOn) flowStop() else act { tk -> Logic.reset(tk, timer!!, settings, tasks) }
                    }, modifier = Modifier.size(48.dp), colors = ButtonDefaults.buttonColors(backgroundColor = BRAND)) { Text("✓", fontSize = 18.sp, color = Color.White) }
                }
            }
            return
        }

        // ---------- Flow: conta para cima; o arco enche até completar cada foco de 50 min ----------
        if (flowOn) {
            val el = flowElapsed(System.currentTimeMillis() + 0L * nowTick)
            LaunchedEffect(nowTick) { if (flowRun) flowCheckBlocks() }
            val s2 = el / 1000L
            val ftxt = if (s2 >= 3600) String.format("%d:%02d:%02d", s2 / 3600, (s2 / 60) % 60, s2 % 60) else String.format("%02d:%02d", s2 / 60, s2 % 60)
            val blk = flowBlockMs()
            val frac = ((el % blk).toFloat() / blk.toFloat()).coerceIn(0f, 1f)
            val done = (el / blk).toInt()
            val toggle = { Haptics.click(ctx); flowToggle() }
            Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                // LagoRing desenha o que falta; no Flow queremos o que já foi: 1 - frac
                LagoRing(1f - frac, flowRun, "focus")
                CircleFit(35.dp) {
                    // toque: play/pausa · toque longo (zerado): volta para o Pomodoro
                    RollingTime(ftxt, if (flowRun) Color.White else INK.copy(alpha = .75f), if (s2 >= 3600) 40.sp else 50.sp,
                        Modifier.clip(RoundedCornerShape(12.dp)).combinedClickable(onClick = { toggle() },
                            onLongClick = { if (!flowRun && el == 0L) { Haptics.taskDone(ctx); flowOn = false; flowSave() } }))
                    if (done > 0) Text("$done ${if (done == 1) "foco" else "focos"}", color = BRAND, fontSize = 11.sp, fontWeight = FontWeight.Medium)
                    if (taskTitle != null || !flowRun) Text(taskTitle ?: "escolher tarefa", color = if (taskTitle != null) INK.copy(alpha = .85f) else MUTED,
                        fontSize = 11.sp, maxLines = 1, overflow = TextOverflow.Ellipsis, textAlign = TextAlign.Center,
                        modifier = Modifier.widthIn(max = 130.dp).padding(top = 2.dp).clip(RoundedCornerShape(8.dp)).clickable { Haptics.click(ctx); onPick() })
                    Spacer(Modifier.height(8.dp))
                    Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.Top) {
                        if (!flowRun && el > 0L) GhostButton(Modifier.offset(y = 2.dp), { Haptics.click(ctx); confirmReset = true }) { StopGlyph(MUTED) }
                        PlayButton(flowRun, if (flowRun) 42.dp else 46.dp, BRAND) { toggle() }
                    }
                }
                OfflineDot()
            }
            return
        }

        val progress = (1f - rem.toFloat() / dur.toFloat()).coerceIn(0f, 1f)
        // último foco do dia feito: tela de encerramento, sem pressa até amanhã
        val dayDone = mode == "focus" && !running && Logic.fullCount(today, settings) >= (Logic.total())
        val sub = when {
            dayDone -> "boa leitura · até amanhã"
            // na pausa, o que importa é a hora de voltar a focar
            running && mode != "focus" -> "volta às " + Surfaces.hhmm(t!!.optLong("endsAt") - Api.skew)
            running -> "até " + Surfaces.hhmm(t!!.optLong("endsAt") - Api.skew)
            rem >= dur -> if (mode == "focus") "pronto para focar" else modeLabel(mode).lowercase()
            else -> "pausado"
        }
        Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            LagoRing(progress, running, mode)
            CircleFit(35.dp) {
                // parado no foco: dá para trocar para o Flow; nas pausas, o nome da pausa
                if (mode != "focus" && !dayDone) Text(modeLabel(mode), color = col, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                val toggle = { Haptics.click(ctx); act { tk -> if (running) Logic.pause(tk, timer!!) else Logic.start(tk, timer!!) } }
                // tocar no tempo também inicia ou pausa (um toque só para voltar a focar depois da pausa)
                // toque: play/pausa · toque longo (parado no início do foco): troca para o Flow
                RollingTime(txt, if (running) Color.White else INK.copy(alpha = .75f), if (secs >= 3600) 40.sp else 50.sp,
                    Modifier.clip(RoundedCornerShape(12.dp)).combinedClickable(onClick = { toggle() },
                        onLongClick = { if (mode == "focus" && !running && rem >= dur) { Haptics.taskDone(ctx); flowOn = true; flowSave() } }))
                // tela limpa: só a hora de voltar (nas pausas) ou o fim do dia
                if (dayDone || (running && mode != "focus")) Text(sub, color = col, fontSize = 11.sp, fontWeight = FontWeight.Medium)
                // tarefa: toque troca, toque longo conclui e já passa para a próxima
                if (!dayDone && mode == "focus" && (taskTitle != null || !running)) {
                    Text(taskTitle ?: "escolher tarefa", color = if (taskTitle != null) INK.copy(alpha = .85f) else MUTED,
                        fontSize = 11.sp, maxLines = 1, overflow = TextOverflow.Ellipsis, textAlign = TextAlign.Center,
                        modifier = Modifier.widthIn(max = 130.dp).padding(top = 2.dp).clip(RoundedCornerShape(8.dp))
                            .combinedClickable(onClick = { Haptics.click(ctx); onPick() },
                                onLongClick = { if (taskId != null) { Haptics.taskDone(ctx); completeTask(taskId) } }))
                }
                Spacer(Modifier.height(8.dp))
                // botões: com o timer correndo, só o pausar; parado, aparecem reiniciar e respirar/pular
                Row(horizontalArrangement = Arrangement.spacedBy(8.dp), verticalAlignment = Alignment.Top) {
                    // reiniciar só aparece quando há o que reiniciar; pular só nas pausas
                    if (!running && rem < dur) GhostButton(Modifier.offset(y = 2.dp), { Haptics.click(ctx); confirmReset = true }) { ResetGlyph(MUTED) }
                    PlayButton(running, if (running) 42.dp else 46.dp, col) { toggle() }
                    if (mode != "focus") GhostButton(Modifier.offset(y = 2.dp), { Haptics.click(ctx); act { tk -> Logic.skipBreak(tk, timer!!, settings) } }) { SkipGlyph(MUTED) }
                }
                // "sem internet" vira o pontinho discreto lá em cima; aqui só erros de verdade
                error?.takeIf { !it.startsWith("Sem internet") }?.let { Text(it, color = Color(0xFFF2867E), fontSize = 10.sp, textAlign = TextAlign.Center, maxLines = 1) }
            }
            OfflineDot()
        }
    }

    /**
     * empilha os itens no centro e encolhe tudo junto o quanto for preciso para
     * nenhum número ou texto encostar no arco/marcas: cada linha é conferida contra
     * o círculo livre (raio da tela menos [inset]) na altura em que ela fica
     */
    @Composable
    private fun CircleFit(inset: Dp, content: @Composable () -> Unit) {
        androidx.compose.ui.layout.Layout(content = content, modifier = Modifier.fillMaxSize()) { ms, cons ->
            val w = cons.maxWidth; val h = cons.maxHeight
            val loose = cons.copy(minWidth = 0, minHeight = 0)
            val ps = ms.map { it.measure(loose) }
            val total = ps.sumOf { it.height }.toFloat()
            val rin = minOf(w, h) / 2f - inset.toPx()
            val mids = FloatArray(ps.size)
            var y = -total / 2f
            var k = 1f
            ps.forEachIndexed { i, p ->
                mids[i] = y + p.height / 2f
                val far = maxOf(kotlin.math.abs(y), kotlin.math.abs(y + p.height))
                val half = p.width / 2f
                val need = kotlin.math.sqrt(half * half + far * far)
                if (need > 0f && p.width > 0) k = minOf(k, rin / need)
                y += p.height
            }
            k = k.coerceIn(.45f, 1f)
            layout(w, h) {
                ps.forEachIndexed { i, p ->
                    val cy = h / 2f + mids[i] * k
                    p.placeWithLayer((w - p.width) / 2, Math.round(cy - p.height / 2f)) { scaleX = k; scaleY = k }
                }
            }
        }
    }

    @Composable
    private fun StopGlyph(color: Color) {
        Canvas(Modifier.size(12.dp)) { drawRoundRect(color, Offset.Zero, size, CornerRadius(2.5.dp.toPx())) }
    }

    /** tempo com dígitos que entram rolando de cima quando mudam */
    @OptIn(androidx.compose.animation.ExperimentalAnimationApi::class)
    @Composable
    private fun RollingTime(txt: String, color: Color, size: androidx.compose.ui.unit.TextUnit, modifier: Modifier = Modifier) {
        val style = androidx.wear.compose.material.LocalTextStyle.current.copy(fontFeatureSettings = "tnum", fontSize = size,
            fontWeight = FontWeight.SemiBold, fontFamily = INTER, letterSpacing = (-1).sp, color = color)
        Row(modifier, verticalAlignment = Alignment.CenterVertically) {
            txt.forEachIndexed { i, ch ->
                if (ch == ':') Text(":", style = style.copy(color = color.copy(alpha = .55f)))
                else androidx.compose.animation.AnimatedContent(targetState = ch, label = "d$i",
                    transitionSpec = {
                        (androidx.compose.animation.slideInVertically(tween(320)) { -it / 2 } + androidx.compose.animation.fadeIn(tween(320))) togetherWith
                            (androidx.compose.animation.slideOutVertically(tween(260)) { it / 2 } + androidx.compose.animation.fadeOut(tween(200)))
                    }) { c -> Text(c.toString(), style = style) }
            }
        }
    }

    /** pontinho âmbar no alto quando o relógio está sem o celular/internet: o que você fizer sincroniza depois */
    @Composable
    private fun OfflineDot() {
        if (!Api.offline && !Api.hasPending()) return
        Box(Modifier.fillMaxSize().padding(top = 22.dp), contentAlignment = Alignment.TopCenter) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Box(Modifier.size(5.dp).clip(CircleShape).background(Color(0xFFF5B84A)))
                Spacer(Modifier.width(4.dp))
                Text("sem celular", color = MUTED, fontSize = 9.sp)
            }
        }
    }

    /** pomodoros do dia em pontinhos, com um respiro onde ficam as pausas longas */
    @Composable
    private fun DayDots(live: Boolean, dim: Boolean = false) {
        val full = Logic.fullCount(today, settings)
        val sat = Logic.isSaturday()
        val tot = maxOf(Logic.total(), full)
        Row(verticalAlignment = Alignment.CenterVertically) {
            for (i in 0 until tot) {
                val bar = RoundedCornerShape(3.dp)
                Box(Modifier.size(width = 9.dp, height = 5.dp).clip(bar).then(
                    when {
                        // modo ambiente: só cinza e contorno, quase sem brilho
                        dim && i < full -> Modifier.background(Color(0xFF8A8A8A))
                        dim -> Modifier.border(1.dp, Color(0xFF4A4A4A), bar)
                        i < full -> Modifier.background(gradOf(BRAND))
                        i == full && live -> Modifier.background(LILAC)
                        i == full -> Modifier.border(1.5.dp, INK.copy(alpha = .8f), bar)
                        else -> Modifier.background(SURF2)
                    }))
                // depois do foco que abre uma pausa longa, um espaço maior
                Spacer(Modifier.width(if (Logic.breakMin(i + 1) > Logic.rhythm.short) 8.dp else 3.dp))
            }
        }
    }

    /**
     * anel igual ao do app: trilho escuro, arco grosso em degradê (verde no foco, azul nas pausas)
     * que começa cheio e vai abrindo com o tempo, brilho suave atrás enquanto roda e a bolinha branca na ponta
     */
    @Composable
    private fun LagoRing(progress: Float, running: Boolean, mode: String) {
        val col = modeColor(mode)
        val sweepT = 360f * (1f - progress).coerceIn(0f, 1f)
        // o arco anda suave entre um segundo e outro
        val sweep by androidx.compose.animation.core.animateFloatAsState(sweepT, tween(if (running) 950 else 400), label = "arc")
        RingArc(sweep, col, running)
    }

    @Composable
    private fun RingArc(sweep: Float, col: Color, running: Boolean) {
        // o brilho só respira com o timer rodando (parado, nada anima e o relógio economiza)
        val glowState: State<Float>? = if (running) {
            val inf = rememberInfiniteTransition(label = "glow")
            inf.animateFloat(.35f, 1f, infiniteRepeatable(tween(1800), RepeatMode.Reverse), label = "g")
        } else null
        val brush = gradOf(col)
        Canvas(Modifier.fillMaxSize()) {
            val c = center
            val sw = 10.dp.toPx()
            val r = size.minDimension / 2f - 7.dp.toPx() - sw / 2f
            drawCircle(TRACK, r, c, style = Stroke(sw))
            if (sweep > .3f) {
                val tl = Offset(c.x - r, c.y - r); val sz = Size(r * 2, r * 2)
                val g = glowState?.value
                if (g != null) drawArc(col.copy(alpha = .16f * g), -90f, sweep, false, tl, sz, style = Stroke(sw * 2.6f, cap = StrokeCap.Round))
                drawArc(brush, -90f, sweep, false, tl, sz, style = Stroke(sw, cap = StrokeCap.Round))
                // bolinha branca na ponta, com um respiro preto em volta
                val a = Math.toRadians((sweep - 90f).toDouble())
                val p = Offset(c.x + r * Math.cos(a).toFloat(), c.y + r * Math.sin(a).toFloat())
                drawCircle(Color.Black, 9.dp.toPx(), p)
                drawCircle(Color.White, 7.dp.toPx(), p)
            }
        }
    }

    /** hexágono de cantos arredondados (o mesmo do app), centrado em [c] com "raio" [r] até a ponta */
    private fun hexPath(c: Offset, r: Float): Path {
        val vx = FloatArray(6); val vy = FloatArray(6)
        for (i in 0 until 6) {
            val a = Math.toRadians(i * 60.0)
            vx[i] = c.x + r * Math.cos(a).toFloat(); vy[i] = c.y + r * Math.sin(a).toFloat()
        }
        val p = Path()
        for (i in 0 until 6) {
            val pr = (i + 5) % 6; val nx = (i + 1) % 6
            val sx = vx[i] + (vx[pr] - vx[i]) * .22f; val sy = vy[i] + (vy[pr] - vy[i]) * .22f
            val ex = vx[i] + (vx[nx] - vx[i]) * .22f; val ey = vy[i] + (vy[nx] - vy[i]) * .22f
            if (i == 0) p.moveTo(sx, sy) else p.lineTo(sx, sy)
            p.quadraticBezierTo(vx[i], vy[i], ex, ey)
        }
        p.close()
        return p
    }

    /**
     * os 4 hexágonos do Wim Hof, iguais aos do app: 3 camadas que abrem e fecham com a respiração
     * (a de fora vem um pouquinho depois, em onda) e a face preta fixa no meio.
     * Verde respirando, azul na retenção. [open]: 0 = ar solto, 1 = pulmão cheio. [dur] 0 = sem animar (segue o valor).
     */
    @Composable
    private fun HexStack(open: Float, dur: Int, hold: Boolean, modifier: Modifier = Modifier, content: @Composable () -> Unit) {
        val a1 = remember { Animatable(open) }; val a2 = remember { Animatable(open) }; val a3 = remember { Animatable(open) }
        if (dur > 0) {
            LaunchedEffect(open, dur) {
                val ease = androidx.compose.animation.core.FastOutSlowInEasing
                launch { a3.animateTo(open, tween(dur, easing = ease)) }
                launch { delay(70); a2.animateTo(open, tween(dur, easing = ease)) }
                launch { delay(140); a1.animateTo(open, tween(dur, easing = ease)) }
            }
        }
        val c1 by androidx.compose.animation.animateColorAsState(if (hold) Color(0xFF0A1F55) else Color(0xFF0E3B27), tween(800), label = "c1")
        val c2 by androidx.compose.animation.animateColorAsState(if (hold) Color(0xFF2F5FD0) else BRAND, tween(800), label = "c2")
        val c3 by androidx.compose.animation.animateColorAsState(if (hold) CY else Color(0xFF3ED598), tween(800), label = "c3")
        Box(modifier, contentAlignment = Alignment.Center) {
            Canvas(Modifier.fillMaxSize()) {
                val rr = size.minDimension / 2f
                val cc = center
                val o1 = if (dur > 0) a1.value else open
                val o2 = if (dur > 0) a2.value else open
                val o3 = if (dur > 0) a3.value else open
                drawPath(hexPath(cc, rr * (.70f + .30f * o1)), c1)
                drawPath(hexPath(cc, rr * .86f * (.767f + .233f * o2)), c2)
                drawPath(hexPath(cc, rr * .72f * (.861f + .139f * o3)), c3)
                drawPath(hexPath(cc, rr * .58f), Color.Black)
            }
            content()
        }
    }

    /** aro de marcas ao redor da tela (60 marcas = 1 a cada 50 s num foco de 50 min) */
    @Composable
    private fun TickBezel(progress: Float, running: Boolean, col: Color) {
        // a ponta só pulsa com o timer rodando (parado, nada anima e o relógio economiza)
        val pulseState: State<Float>? = if (running) {
            val inf = rememberInfiniteTransition(label = "bezel")
            inf.animateFloat(.45f, 1f, infiniteRepeatable(tween(1100), RepeatMode.Reverse), label = "pulse")
        } else null
        // seno e cosseno das 60 marcas calculados uma vez só
        val trig = remember { FloatArray(120).also { a -> for (i in 0 until 60) { val g = Math.toRadians(i * 6.0 - 90.0); a[i * 2] = Math.cos(g).toFloat(); a[i * 2 + 1] = Math.sin(g).toFloat() } } }
        Canvas(Modifier.fillMaxSize()) {
            val pulse = pulseState?.value ?: 1f
            val n = 60
            val r = size.minDimension / 2f - 4.dp.toPx()
            val lit = progress * n
            val head = lit.toInt().coerceAtMost(n - 1)
            val showHead = progress > 0f && progress < 1f
            for (i in 0 until n) {
                val cx = trig[i * 2]; val cy = trig[i * 2 + 1]
                val major = i % 5 == 0
                val isHead = showHead && i == head
                val len = when { isHead -> 12.dp; major -> 7.dp; else -> 4.5.dp }.toPx()
                val on = i < head || (!showHead && progress >= 1f)
                val c = when {
                    isHead -> Color.White.copy(alpha = if (running) pulse else .9f)
                    on -> androidx.compose.ui.graphics.lerp(col, LILAC, i / n.toFloat())
                    else -> Color.White.copy(alpha = if (major) .26f else .12f)
                }
                drawLine(c, Offset(center.x + cx * (r - len), center.y + cy * (r - len)), Offset(center.x + cx * r, center.y + cy * r),
                    strokeWidth = (if (isHead) 3.dp else 2.dp).toPx(), cap = StrokeCap.Round)
            }
        }
    }

    /** botão principal ▶/❚❚ com gradiente roxo; desenhado à mão, sem depender de emoji */
    @Composable
    private fun PlayButton(running: Boolean, sz: Dp, col: Color, onClick: () -> Unit) {
        Box(Modifier.size(sz).clip(CircleShape).background(Brush.verticalGradient(listOf(androidx.compose.ui.graphics.lerp(col, Color.White, .12f), col)))
            .clickable { onClick() }, contentAlignment = Alignment.Center) {
            PlayGlyph(running, Color.White, sz * .34f)
        }
    }

    @Composable
    private fun PlayGlyph(running: Boolean, color: Color, sz: Dp) {
        Canvas(Modifier.size(sz)) {
            val w = size.width; val h = size.height
            if (running) {
                val bw = w * .3f
                drawRoundRect(color, Offset(w * .1f, 0f), Size(bw, h), CornerRadius(bw / 3f))
                drawRoundRect(color, Offset(w * .9f - bw, 0f), Size(bw, h), CornerRadius(bw / 3f))
            } else {
                val p = Path().apply { moveTo(w * .18f, 0f); lineTo(w, h / 2f); lineTo(w * .18f, h); close() }
                drawPath(p, color)
                drawPath(p, color, style = Stroke(w * .12f, join = StrokeJoin.Round))
            }
        }
    }

    @Composable
    private fun GhostButton(modifier: Modifier = Modifier, onClick: () -> Unit, content: @Composable () -> Unit) {
        Box(modifier.size(34.dp).clip(CircleShape).background(Brush.verticalGradient(listOf(Color.White.copy(alpha = .14f), Color.White.copy(alpha = .05f))))
            .border(1.dp, Brush.verticalGradient(listOf(Color.White.copy(alpha = .35f), Color.White.copy(alpha = .04f))), CircleShape)
            .clickable { onClick() }, contentAlignment = Alignment.Center) { content() }
    }

    @Composable
    private fun ResetGlyph(color: Color) {
        Canvas(Modifier.size(15.dp)) {
            val sw = 1.8.dp.toPx()
            drawArc(color, -60f, 300f, false, topLeft = Offset(sw, sw), size = Size(size.width - 2 * sw, size.height - 2 * sw),
                style = Stroke(sw, cap = StrokeCap.Round))
            // ponta da seta no fim do arco
            val r = size.width / 2f - sw
            val a = Math.toRadians(-60.0)
            val tip = Offset(center.x + r * Math.cos(a).toFloat(), center.y + r * Math.sin(a).toFloat())
            drawLine(color, tip, tip + Offset(-4.dp.toPx(), -0.5.dp.toPx()), sw, StrokeCap.Round)
            drawLine(color, tip, tip + Offset(0.5.dp.toPx(), 4.dp.toPx()), sw, StrokeCap.Round)
        }
    }

    @Composable
    private fun SkipGlyph(color: Color) {
        Canvas(Modifier.size(13.dp)) {
            val w = size.width; val h = size.height
            drawPath(Path().apply { moveTo(0f, 0f); lineTo(w * .72f, h / 2f); lineTo(0f, h); close() }, color)
            drawRoundRect(color, Offset(w * .8f, 0f), Size(w * .2f, h), CornerRadius(w * .08f))
        }
    }

    @Composable
    private fun CheckGlyph(color: Color, sz: Dp) {
        Canvas(Modifier.size(sz)) {
            val w = size.width
            drawPath(Path().apply { moveTo(w * .18f, w * .52f); lineTo(w * .42f, w * .74f); lineTo(w * .84f, w * .28f) }, color,
                style = Stroke(w * .14f, cap = StrokeCap.Round, join = StrokeJoin.Round))
        }
    }

    // ---------------- hoje: tempo focado e linha do dia ----------------

    /** segunda tela: quanto já focou hoje, quantos pomodoros e onde eles caíram no dia */
    @Composable
    private fun TodayScreen(onTasks: () -> Unit) {
        var nowMs by remember { mutableLongStateOf(System.currentTimeMillis()) }
        LaunchedEffect(Unit) { while (true) { nowMs = System.currentTimeMillis(); delay(30_000) } }
        val ss = today?.optJSONObject("sessions")
        // blocos em minutos desde a meia-noite (horário do relógio)
        val blocks = mutableListOf<Pair<Float, Float>>()
        var poms = 0
        val zone = java.time.ZoneId.systemDefault()
        fun minOfDay(ms: Long): Float {
            val z = java.time.Instant.ofEpochMilli(ms).atZone(zone)
            return z.hour * 60f + z.minute + z.second / 60f
        }
        ss?.keys()?.forEach { k ->
            val x = ss.optJSONObject(k) ?: return@forEach
            val m = x.optDouble("min", 0.0).toFloat()
            val at = x.optLong("at", 0L)
            if (x.optBoolean("full", m >= settings.focus)) poms++
            if (at > 0L && m > 0f) {
                val end = minOfDay(at - Api.skew)
                blocks += maxOf(0f, end - m) to end
            }
        }
        // período ativo do timer agora (aparece pulsando na linha)
        val t = timer
        val liveBlock = if (t != null && t.optBoolean("running") && t.optString("mode", "focus") == "focus") {
            val start = t.optLong("endsAt") - t.optLong("duration") - Api.skew
            minOfDay(start) to minOfDay(nowMs)
        } else null
        val nowMin = minOfDay(nowMs)
        val first = (blocks.map { it.first } + listOfNotNull(liveBlock?.first)).minOrNull()
        val last = (blocks.map { it.second } + nowMin).max()
        val startH = minOf(8, ((first ?: 480f) / 60f).toInt())
        val endH = maxOf(20, Math.ceil(last / 60.0).toInt()).coerceAtMost(24)
        val mins = Math.round(Logic.dayMinutes(today)).toInt()
        // onde o tempo foi: tarefas com mais minutos hoje
        val byTask = mutableMapOf<String, Double>()
        ss?.keys()?.forEach { k ->
            val x = ss.optJSONObject(k) ?: return@forEach
            val nm = x.optString("title").takeIf { it.isNotBlank() } ?: "Sem tarefa"
            byTask[nm] = (byTask[nm] ?: 0.0) + x.optDouble("min", 0.0)
        }
        val top = byTask.entries.sortedByDescending { it.value }.take(2)

        CircleFit(14.dp) {
            Text("Hoje", color = BRAND, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
            Text(buildAnnotatedString {
                val big = SpanStyle(fontSize = 38.sp, fontWeight = FontWeight.SemiBold, color = Color.White)
                val small = SpanStyle(fontSize = 15.sp, fontWeight = FontWeight.Medium, color = MUTED)
                if (mins >= 60) {
                    withStyle(big) { append("${mins / 60}") }; withStyle(small) { append("h ") }
                    withStyle(big) { append(String.format("%02d", mins % 60)) }; withStyle(small) { append("min") }
                } else {
                    withStyle(big) { append("$mins") }; withStyle(small) { append("min") }
                }
            }, letterSpacing = (-0.5).sp)
            // pomodoros do dia em pontinhos (até 10; depois disso vira número)
            Row(verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                if (poms in 1..10) repeat(poms) { Box(Modifier.size(width = 9.dp, height = 5.dp).clip(RoundedCornerShape(3.dp)).background(gradOf(BRAND))) }
                Text(" $poms de ${Logic.total()} pomodoros", color = BRAND, fontSize = 11.sp, fontWeight = FontWeight.Medium)
            }
            Spacer(Modifier.height(12.dp))
            DayTimeline(blocks, liveBlock, nowMin, startH, endH)
            Row(Modifier.width(132.dp).padding(top = 3.dp), horizontalArrangement = Arrangement.SpaceBetween) {
                val mid = (startH + endH) / 2
                listOf(startH, mid, endH).forEach { Text("${it}h", color = MUTED.copy(alpha = .8f), fontSize = 9.sp) }
            }
            Spacer(Modifier.height(8.dp))
            if (top.isEmpty()) {
                Text("Nenhum foco ainda hoje", color = MUTED, fontSize = 10.sp,
                    modifier = Modifier.clip(CircleShape).clickable { Haptics.click(this@MainActivity); onTasks() }.padding(horizontal = 8.dp, vertical = 2.dp))
            } else top.forEach { (nm, m) ->
                Row(Modifier.widthIn(max = 130.dp).padding(vertical = 1.dp), verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.size(5.dp).clip(CircleShape).background(BRAND))
                    Spacer(Modifier.width(5.dp))
                    Text(nm, color = INK, fontSize = 10.sp, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.weight(1f, fill = false))
                    Text("  " + Logic.fmtMin(m), color = MUTED, fontSize = 10.sp, maxLines = 1)
                }
            }
        }
    }

    /** linha do dia: trilho escuro, blocos roxos de cada foco, marcador branco de agora */
    @Composable
    private fun DayTimeline(blocks: List<Pair<Float, Float>>, live: Pair<Float, Float>?, nowMin: Float, startH: Int, endH: Int) {
        val inf = rememberInfiniteTransition(label = "tl")
        val a by inf.animateFloat(.5f, 1f, infiniteRepeatable(tween(900), RepeatMode.Reverse), label = "live")
        Canvas(Modifier.width(132.dp).height(18.dp)) {
            val lo = startH * 60f; val span = (endH - startH) * 60f
            fun x(m: Float) = ((m - lo) / span).coerceIn(0f, 1f) * size.width
            val th = 10.dp.toPx(); val top = (size.height - th) / 2f
            val cr = CornerRadius(th / 2f)
            drawRoundRect(SURF2, Offset(0f, top), Size(size.width, th), cr)
            // linhas finas de cada hora cheia
            for (h in startH + 1 until endH) drawLine(Color.Black.copy(alpha = .55f), Offset(x(h * 60f), top), Offset(x(h * 60f), top + th), 1f)
            val minW = 2.5.dp.toPx()
            blocks.forEach { (s, e) ->
                val x0 = x(s); val w = maxOf(minW, x(e) - x0)
                drawRoundRect(gradOf(BRAND), Offset(x0, top), Size(w, th), CornerRadius(3.dp.toPx()))
            }
            live?.let { (s, e) ->
                val x0 = x(s); val w = maxOf(minW, x(e) - x0)
                drawRoundRect(LILAC.copy(alpha = a), Offset(x0, top), Size(w, th), CornerRadius(3.dp.toPx()))
            }
            val nx = x(nowMin)
            drawLine(Color.White, Offset(nx, 0f), Offset(nx, size.height), 2.dp.toPx(), StrokeCap.Round)
        }
    }

    /** conclui uma tarefa; se era a do timer, já passa para a próxima (ordem alfabética) */
    private fun completeTask(id: String) {
        val ct = tasks[id] ?: return
        val wasCur = timer?.optString("taskId") == id
        act { tk ->
            Logic.markDone(tk, id, ct)
            if (wasCur) {
                val next = Logic.sortedOpen(tasks.filterKeys { it != id }, settings).firstOrNull()
                Logic.selectTask(tk, timer!!, next)
            } else null
        }
    }

    @Composable
    private fun TaskScreen(onDone: () -> Unit) {
        val open = Logic.sortedOpen(tasks, settings)
        val done = Logic.doneToday(tasks)
        val cur = timer?.optString("taskId")?.takeIf { it.isNotEmpty() && it != "null" }
        val runningNow = timer?.optBoolean("running") == true
        val state = rememberScalingLazyListState(initialCenterItemIndex = 1)
        ScalingLazyColumn(state = state, modifier = Modifier.fillMaxSize(),
            verticalArrangement = Arrangement.spacedBy(6.dp)) {
            item {
                Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.padding(bottom = 2.dp)) {
                    Text("Tarefas", color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                    Text("${open.size} ${if (open.size == 1) "aberta" else "abertas"} · ${Logic.fmtMin(Logic.dayMinutes(today))} hoje",
                        color = MUTED, fontSize = 10.sp)
                }
            }
            if (open.isEmpty()) item {
                Text("Tudo feito por hoje", color = MUTED, fontSize = 12.sp, textAlign = TextAlign.Center, modifier = Modifier.padding(vertical = 8.dp))
            }
            items(open) { id ->
                val t = tasks[id]!!
                val isCur = cur == id
                val n = Logic.taskCount(id, t, today)
                val est = maxOf(1, t.optInt("est", 1))
                TaskRow(
                    title = t.optString("title"),
                    sub = if (isCur) (if (runningNow) "em foco agora" else "selecionada") else "$n/$est pomodoro" + if (est > 1) "s" else "",
                    current = isCur, playing = isCur && runningNow,
                    onCheck = { Haptics.click(this@MainActivity); completeTask(id) },
                    onPlay = {
                        Haptics.click(this@MainActivity)
                        act { tk ->
                            if (isCur) { if (runningNow) Logic.pause(tk, timer!!) else Logic.start(tk, timer!!) }
                            else {
                                val sel = Logic.selectTask(tk, timer!!, id)
                                // escolher uma tarefa com o foco parado já começa (igual ao ▶ do site)
                                if (!sel.optBoolean("running") && sel.optString("mode", "focus") == "focus") Logic.start(tk, sel) else sel
                            }
                        }
                        onDone()
                    }
                )
            }
            if (done.isNotEmpty()) item {
                Text("Concluídas", color = MUTED, fontSize = 10.sp, fontWeight = FontWeight.Medium, modifier = Modifier.padding(top = 6.dp))
            }
            items(done) { id ->
                Row(Modifier.fillMaxWidth().padding(horizontal = 10.dp, vertical = 2.dp), verticalAlignment = Alignment.CenterVertically) {
                    Box(Modifier.size(18.dp).clip(CircleShape).background(BRAND.copy(alpha = .85f)), contentAlignment = Alignment.Center) {
                        CheckGlyph(Color.White, 12.dp)
                    }
                    Spacer(Modifier.width(9.dp))
                    Text(tasks[id]?.optString("title") ?: "", color = MUTED, fontSize = 12.sp, textDecoration = TextDecoration.LineThrough,
                        maxLines = 1, overflow = TextOverflow.Ellipsis)
                }
            }
            item {
                // Solfeggio 528 Hz: só toca quando você liga aqui (não começa com o foco)
                val toneOn = ToneService.playing.value
                SmallRow("Solfeggio 528 Hz", if (toneOn) "ligado" else "desligado", toneOn) { ToneService.toggle(this@MainActivity) }
            }
            item {
                var dndOn by remember { mutableStateOf(Dnd.enabled(this@MainActivity)) }
                SmallRow("Não perturbe no foco", if (dndOn) "ligado" else "desligado", dndOn) {
                    val want = !dndOn
                    if (want && !Dnd.granted(this@MainActivity)) {
                        // o Wear OS pede a permissão uma vez; depois é só ligar
                        if (!Dnd.askAccess(this@MainActivity)) error = "Libere o Não perturbe para o CapiFoco nas configurações"
                    }
                    dndOn = want; Dnd.setEnabled(this@MainActivity, want)
                    Dnd.apply(this@MainActivity, timer)
                }
            }
            if (cur != null) item {
                SmallRow("Sem tarefa", null, false) { act { tk -> Logic.selectTask(tk, timer!!, null) }; onDone() }
            }
            item {
                Box(Modifier.padding(top = 4.dp).size(40.dp).clip(CircleShape).background(SURF).clickable { onDone() },
                    contentAlignment = Alignment.Center) { Text("✕", color = INK, fontSize = 14.sp) }
            }
        }
    }

    /** linha de tarefa: círculo para concluir, nome e botão ▶ para focar nela */
    @Composable
    private fun TaskRow(title: String, sub: String, current: Boolean, playing: Boolean, onCheck: () -> Unit, onPlay: () -> Unit) {
        val shape = RoundedCornerShape(24.dp)
        Row(
            Modifier.fillMaxWidth().clip(shape).background(if (current) SURF2 else SURF)
                .then(if (current) Modifier.border(1.dp, BRAND.copy(alpha = .55f), shape) else Modifier)
                .clickable { onPlay() }
                .padding(start = 4.dp, end = 7.dp, top = 6.dp, bottom = 6.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Box(Modifier.size(32.dp).clip(CircleShape).clickable { onCheck() }, contentAlignment = Alignment.Center) {
                Box(Modifier.size(18.dp).clip(CircleShape).border(2.dp, if (current) BRAND else MUTED.copy(alpha = .7f), CircleShape))
            }
            Column(Modifier.weight(1f).padding(start = 2.dp, end = 4.dp)) {
                Text(title, color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.Medium, maxLines = 2, overflow = TextOverflow.Ellipsis, lineHeight = 16.sp)
                Text(sub, color = if (current) BRAND else MUTED, fontSize = 10.sp, maxLines = 1)
            }
            Box(Modifier.size(30.dp).clip(CircleShape).background(if (current) gradOf(BRAND) else Brush.linearGradient(listOf(SURF2, SURF2))),
                contentAlignment = Alignment.Center) {
                PlayGlyph(playing, if (current) Color.White else BRAND, 10.dp)
            }
        }
    }

    @Composable
    private fun SmallRow(label: String, value: String?, on: Boolean, onClick: () -> Unit) {
        Row(
            Modifier.fillMaxWidth().clip(RoundedCornerShape(20.dp)).background(SURF).clickable { Haptics.click(this@MainActivity); onClick() }
                .padding(horizontal = 14.dp, vertical = 9.dp),
            verticalAlignment = Alignment.CenterVertically
        ) {
            Text(label, color = INK, fontSize = 12.sp, modifier = Modifier.weight(1f), maxLines = 1, overflow = TextOverflow.Ellipsis)
            if (value != null) {
                // chavinha liga/desliga
                Box(Modifier.size(width = 28.dp, height = 16.dp).clip(CircleShape).background(if (on) BRAND else Color(0xFF33483F)),
                    contentAlignment = if (on) Alignment.CenterEnd else Alignment.CenterStart) {
                    Box(Modifier.padding(2.dp).size(12.dp).clip(CircleShape).background(Color.White))
                }
            }
        }
    }

    // ---------------- respiração (Wim Hof) ----------------

    private fun keepScreen(on: Boolean) {
        if (on) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
        else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON)
    }

    private fun updateBreathCfg(c: Logic.BreathCfg) {
        breathCfg = c
        val tk = token ?: return
        lifecycleScope.launch { runCatching { Logic.saveBreathCfg(tk, c) } }
    }

    private fun saveBreath(holds: List<Int>, c: Logic.BreathCfg, hr: JSONObject?) {
        val tk = token ?: return
        lifecycleScope.launch {
            try { Logic.saveBreath(tk, holds, c, hr) } catch (e: Exception) { error = "Não consegui salvar a respiração" }
        }
    }

    /** ícone de pulmões (desenho do Tabler Icons, licença MIT) */
    private val lungPaths by lazy {
        listOf(
            "M6.081 20c1.612 0 2.919 -1.335 2.919 -2.98v-9.763c0 -.694 -.552 -1.257 -1.232 -1.257c-.205 0 -.405 .052 -.584 .15l-.13 .083c-1.46 1.059 -2.432 2.647 -3.033 4.34c-.39 1.1 -.694 2.591 -.936 4.47c-.26 2.02 1.261 4.957 3.016 4.957z",
            "M17.92 20c-1.613 0 -2.92 -1.335 -2.92 -2.98v-9.763c0 -.694 .552 -1.257 1.233 -1.257c.204 0 .405 .052 .584 .15l.13 .083c1.46 1.059 2.432 2.647 3.033 4.34c.39 1.1 .694 2.591 .936 4.47c.26 2.02 -1.261 4.957 -3.016 4.957z",
            "M9 12a3 3 0 0 0 3 -3a3 3 0 0 0 3 3",
            "M12 4v5"
        ).map { PathParser().parsePathString(it).toPath() }
    }

    @Composable
    private fun LungsIcon(color: Color) {
        Canvas(Modifier.size(18.dp)) {
            val k = size.width / 24f
            scale(k, k, pivot = Offset.Zero) {
                lungPaths.forEach { drawPath(it, color, style = Stroke(width = 2f, cap = StrokeCap.Round, join = StrokeJoin.Round)) }
            }
        }
    }

    private fun mmss(sec: Long) = String.format("%d:%02d", sec / 60, sec % 60)

    @OptIn(ExperimentalFoundationApi::class)
    @Composable
    private fun BreathScreen(onExit: () -> Unit) {
        val cfg = breathCfg
        // a sessão roda num serviço (BreathService): sair do app não encerra; a tela só mostra o estado
        val S = BreathSession
        var phase by S.phase
        val round by S.round
        val count by S.count
        val label by S.label
        val inhaling by S.inhaling
        val holdT0 by S.holdT0
        var nowMs by remember { mutableLongStateOf(System.currentTimeMillis()) }
        val runId by S.runId
        val holds = S.holds
        val (inMs, exMs) = cfg.paceMs()
        val hrNow by S.hrNow
        val hrStatus by S.hrStatus
        val hrAll = S.hrAll
        val holdMins = S.holdMins
        LaunchedEffect(Unit) {
            if (!HeartRate.allowed(this@MainActivity)) askHeartRate()
        }
        S.saveError.value?.let { error = it; S.saveError.value = null }

        fun stop() { S.stop(this@MainActivity) }

        // box breathing 4-4-4-4 (inspire 4, segure 4, solte 4, segure vazio 4; 4 rodadas), aberta pelo botão "Box"
        var f78 by remember { mutableStateOf("off") }      // off, run, done
        var f78Phase by remember { mutableStateOf("in") }  // in, hold, out, hold2
        var f78Cycle by remember { mutableIntStateOf(0) }
        var f78Left by remember { mutableIntStateOf(0) }
        var f78Run by remember { mutableIntStateOf(0) }
        fun stop78() { f78Run = 0; f78 = if (f78Cycle > 1) "done" else "off"; if (f78 == "done") f78Cycle -= 1 }

        val active = phase == "breath" || phase == "hold" || phase == "recover" || f78 == "run"
        LaunchedEffect(active) { breathActive = active }
        DisposableEffect(Unit) { onDispose { breathActive = false } }
        BackHandler {
            when {
                f78 == "run" -> stop78()
                f78 == "done" -> f78 = "off"
                // deslizar para sair durante a sessão: o app vai para o fundo e a respiração continua
                // (encerrar: segure a tela ou toque em "Encerrar" na notificação)
                S.running -> moveTaskToBack(true)
                else -> { S.reset(); onExit() }
            }
        }
        // tela acesa só enquanto você está olhando a sessão; saindo do app ela continua no fundo
        DisposableEffect(S.running) {
            if (S.running) keepScreen(true)
            onDispose { keepScreen(false) }
        }
        LaunchedEffect(phase) { while (phase == "hold") { nowMs = System.currentTimeMillis(); delay(250) } }

        LaunchedEffect(f78Run) {
            if (f78Run == 0) return@LaunchedEffect
            val ctx = this@MainActivity
            keepScreen(true)
            try {
                val P = breathPat
                for (c in 1..P.cycles) {
                    f78Cycle = c
                    f78Phase = "in"; Haptics.inhale(ctx)
                    for (s in P.inh downTo 1) { f78Left = s; delay(1000) }
                    if (P.hold > 0) { f78Phase = "hold"; Haptics.exhale(ctx)   // dois toques curtos: segure cheio
                        for (s in P.hold downTo 1) { f78Left = s; delay(1000) } }
                    f78Phase = "out"; Haptics.holdStart(ctx) // uma vibração longa: solte devagar
                    for (s in P.out downTo 1) { f78Left = s; delay(1000) }
                    if (P.hold2 > 0) { f78Phase = "hold2"; Haptics.exhale(ctx)  // dois toques curtos: segure vazio
                        for (s in P.hold2 downTo 1) { f78Left = s; delay(1000) } }
                }
                f78 = "done"; f78Run = 0
                Haptics.done(ctx)
            } finally {
                keepScreen(false)
            }
        }

        val breathCol = BRAND; val holdCol = LILAC

        if (f78 == "done") {
            val secs = f78Cycle * breathPat.cycleSec.toLong()
            Column(Modifier.fillMaxSize().padding(horizontal = 22.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
                Text("${breathPat.name} concluída", color = INK, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
                Text("$f78Cycle ${if (f78Cycle == 1) "rodada" else "rodadas"} · ${mmss(secs)}", color = breathCol, fontSize = 13.sp, fontWeight = FontWeight.Medium)
                Spacer(Modifier.height(10.dp))
                Chip(onClick = { f78 = "run"; f78Cycle = 0; f78Run = (System.currentTimeMillis() % 100000).toInt() + 1 }, label = { Text("Fazer de novo") },
                    colors = ChipDefaults.secondaryChipColors(), modifier = Modifier.fillMaxWidth())
                Spacer(Modifier.height(6.dp))
                Chip(onClick = { f78 = "off"; onExit() }, label = { Text("Voltar ao foco") },
                    colors = ChipDefaults.primaryChipColors(backgroundColor = modeColor("focus"), contentColor = Color.White), modifier = Modifier.fillMaxWidth())
            }
        } else if (f78 == "run") {
            val target = if (f78Phase == "out" || f78Phase == "hold2") 0.62f else 1f
            val dur = when (f78Phase) { "in" -> breathPat.inh * 1000; "out" -> breathPat.out * 1000; else -> 300 }
            val anim = remember { Animatable(0.62f) }
            LaunchedEffect(target, dur) { anim.animateTo(target, tween(dur)) }
            val col = if (f78Phase == "hold" || f78Phase == "hold2") holdCol else breathCol
            Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                Canvas(Modifier.size(160.dp)) {
                    val maxR = size.minDimension / 2f
                    drawCircle(color = SURF2, radius = maxR - 1.dp.toPx(), style = Stroke(width = 1.5.dp.toPx()))
                    val rr = maxR * anim.value
                    drawCircle(brush = Brush.radialGradient(listOf(if (col == holdCol) Color(0xFF284136) else Color(0xFF59A284), if (col == holdCol) Color(0xFF15261F) else Color(0xFF0A8762)), center = center, radius = rr.coerceAtLeast(1f)), radius = rr)
                    drawCircle(color = col, radius = rr, style = Stroke(width = 1.5.dp.toPx()))
                }
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text("$f78Left", color = Color.White, fontSize = 44.sp, fontWeight = FontWeight.SemiBold)
                    Text(when (f78Phase) { "in" -> "Inspire"; "hold" -> "Segure"; "hold2" -> "Segure vazio"; else -> "Solte" },
                        color = Color.White.copy(alpha = .92f), fontSize = 14.sp, fontWeight = FontWeight.Medium)
                }
                Box(Modifier.fillMaxSize().padding(top = 16.dp), contentAlignment = Alignment.TopCenter) {
                    if (breathPat.cycles > 8) Text("$f78Cycle de ${breathPat.cycles}", color = MUTED, fontSize = 11.sp, fontWeight = FontWeight.Medium)
                    else Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                        for (i in 1..breathPat.cycles) {
                            Box(Modifier.size(if (i == f78Cycle) 8.dp else 6.dp).clip(CircleShape)
                                .background(when { i < f78Cycle -> INK; i == f78Cycle -> col; else -> SURF2 }))
                        }
                    }
                }
            }
        } else when (phase) {
            "setup" -> {
                // tudo numa tela só, sem rolar (assim o deslizar leva direto para a próxima tela)
                val ctx = this@MainActivity
                // os hexágonos respirando devagar; tocar neles começa (só Wim Hof, 3 rodadas de 30)
                val idleT = rememberInfiniteTransition(label = "idle")
                val idle by idleT.animateFloat(.45f, 1f, infiniteRepeatable(tween(3200), RepeatMode.Reverse), label = "i")
                Column(Modifier.fillMaxSize(), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
                    Text("Wim Hof", color = BRAND, fontSize = 11.sp, fontWeight = FontWeight.SemiBold)
                    Spacer(Modifier.height(4.dp))
                    HexStack(idle, 0, false, Modifier.size(132.dp).clip(CircleShape).clickable { Haptics.click(ctx); S.start(ctx, cfg) }) {
                        Column(horizontalAlignment = Alignment.CenterHorizontally) {
                            Text("${cfg.breaths}", color = Color.White, fontSize = 30.sp, fontWeight = FontWeight.SemiBold)
                            Text("toque", color = Color(0xFF3ED598), fontSize = 10.sp, fontWeight = FontWeight.Medium)
                        }
                    }
                    Spacer(Modifier.height(6.dp))
                    Text("${cfg.rounds} rodadas de ${cfg.breaths}", color = MUTED, fontSize = 11.sp)
                    if (!hrAllowed) {
                        Spacer(Modifier.height(6.dp))
                        Text("Permitir batimentos", color = Color(0xFFF2867E), fontSize = 11.sp,
                            modifier = Modifier.clip(CircleShape).clickable { askHeartRate() }.padding(horizontal = 8.dp, vertical = 3.dp))
                    }
                }
            }
            "done" -> {
                val best = holds.maxOrNull() ?: 0
                val state = rememberScalingLazyListState()
                ScalingLazyColumn(state = state, modifier = Modifier.fillMaxSize()) {
                    item { Text("Sessão concluída", color = INK, fontSize = 15.sp, fontWeight = FontWeight.SemiBold) }
                    item { Text("Melhor retenção: ${mmss(best.toLong())}", color = holdCol, fontSize = 13.sp, fontWeight = FontWeight.Medium) }
                    if (hrAll.isNotEmpty()) item {
                        Text("♥ média ${Math.round(hrAll.average())} · mín ${hrAll.min()} · máx ${hrAll.max()}", color = MUTED, fontSize = 11.sp)
                    }
                    holds.forEachIndexed { i, s ->
                        item {
                            val bpm = holdMins.getOrNull(i)?.takeIf { it > 0 }
                            Text("Rodada ${i + 1}   ${mmss(s.toLong())}" + (bpm?.let { "  ·  ♥ $it" } ?: ""), color = if (s == best) INK else MUTED,
                                fontSize = 14.sp, fontWeight = if (s == best) FontWeight.SemiBold else FontWeight.Normal)
                        }
                    }
                    item { Chip(onClick = { S.reset() }, label = { Text("Fazer de novo") }, colors = ChipDefaults.secondaryChipColors(), modifier = Modifier.fillMaxWidth()) }
                    item { Chip(onClick = { S.reset(); onExit() }, label = { Text("Voltar ao foco") },
                        colors = ChipDefaults.primaryChipColors(backgroundColor = modeColor("focus"), contentColor = Color.White), modifier = Modifier.fillMaxWidth()) }
                }
            }
            else -> {
                val target = when (phase) { "hold" -> 0.56f; "recover" -> if (inhaling) 1f else 0.62f; else -> if (inhaling) 1f else 0.62f }
                val dur = when (phase) { "hold" -> 1200; "recover" -> 1500; else -> if (inhaling) inMs.toInt() else exMs.toInt() }
                val open = ((target - .56f) / .44f).coerceIn(0f, 1f)
                val col = if (phase == "hold") CY else Color(0xFF3ED598)
                Box(
                    Modifier.fillMaxSize().combinedClickable(
                        onClick = { if (phase == "hold") S.release() },
                        // segurar a tela encerra a sessão (salva as rodadas feitas)
                        onLongClick = { Haptics.click(this@MainActivity); stop() }
                    ),
                    contentAlignment = Alignment.Center
                ) {
                    // os 4 hexágonos: abrem ao inspirar, fecham ao soltar, ficam azuis segurando
                    HexStack(open, dur, phase == "hold", Modifier.size(170.dp)) {}
                    Column(horizontalAlignment = Alignment.CenterHorizontally) {
                        val big = when (phase) {
                            "hold" -> mmss((nowMs - holdT0).coerceAtLeast(0) / 1000)
                            "recover" -> if (count > 0) "$count" else ""
                            else -> "$count"
                        }
                        Text(big, color = Color.White, fontSize = if (phase == "hold") 28.sp else 40.sp, fontWeight = FontWeight.SemiBold)
                        // o que fazer agora: uma palavra, logo abaixo do número, na cor da fase
                        Text(label, color = col, fontSize = 12.sp, fontWeight = FontWeight.Medium, textAlign = TextAlign.Center,
                            maxLines = 1, modifier = Modifier.widthIn(max = 96.dp))
                    }
                    // batimentos: discreto, embaixo, com o coração pulsando no ritmo
                    if (hrAllowed) HeartBadge(hrNow, hrStatus)
                    // rodadas: pontinhos no topo (cheio = feita, cor = atual)
                    Box(Modifier.fillMaxSize().padding(top = 16.dp), contentAlignment = Alignment.TopCenter) {
                        Row(horizontalArrangement = Arrangement.spacedBy(6.dp)) {
                            for (i in 1..cfg.rounds) {
                                Box(Modifier.size(if (i == round) 8.dp else 6.dp).clip(CircleShape)
                                    .background(when { i < round -> INK; i == round -> col; else -> SURF2 }))
                            }
                        }
                    }
                }
            }
        }
    }

    /**
     * batimentos durante a respiração: coraçãozinho que pulsa no ritmo + número, bem discreto,
     * na parte de baixo da tela. Enquanto o sensor acerta, mostra "--" apagado.
     */
    @Composable
    private fun HeartBadge(bpm: Int, status: String?) {
        val live = bpm > 0 && status == null
        val beatMs = if (live) (60_000 / bpm.coerceIn(30, 200)) else 1000
        val inf = rememberInfiniteTransition(label = "hr")
        val beat by inf.animateFloat(1f, 1.22f, infiniteRepeatable(tween(beatMs / 2), RepeatMode.Reverse), label = "beat")
        val heart = Color(0xFFFF6B8A)
        Box(Modifier.fillMaxSize().padding(bottom = 20.dp), contentAlignment = Alignment.BottomCenter) {
            Row(
                Modifier.clip(CircleShape).background(Color(0x991C2333)).padding(horizontal = 10.dp, vertical = 4.dp),
                verticalAlignment = Alignment.CenterVertically
            ) {
                Canvas(Modifier.size(11.dp)) {
                    val k = if (live) beat else 1f
                    val w = size.width * k; val h = size.height * k
                    val ox = (size.width - w) / 2f; val oy = (size.height - h) / 2f
                    val path = androidx.compose.ui.graphics.Path().apply {
                        moveTo(ox + w / 2f, oy + h * .92f)
                        cubicTo(ox - w * .05f, oy + h * .55f, ox + w * .05f, oy + h * .02f, ox + w / 2f, oy + h * .28f)
                        cubicTo(ox + w * .95f, oy + h * .02f, ox + w * 1.05f, oy + h * .55f, ox + w / 2f, oy + h * .92f)
                        close()
                    }
                    drawPath(path, color = if (live) heart else MUTED.copy(alpha = .6f))
                }
                Spacer(Modifier.width(5.dp))
                Text(if (live) "$bpm" else "--", color = if (live) INK else MUTED, fontSize = 13.sp, fontWeight = FontWeight.SemiBold,
                    style = androidx.wear.compose.material.LocalTextStyle.current.copy(fontFeatureSettings = "tnum"))
                Spacer(Modifier.width(3.dp))
                Text("bpm", color = MUTED, fontSize = 9.sp)
            }
        }
    }

    /** botão pequeno arredondado: cada toque troca o valor do ajuste */
    @Composable
    private fun Pill(text: String, onClick: () -> Unit) {
        Box(Modifier.clip(CircleShape).background(SURF2).clickable { Haptics.click(this@MainActivity); onClick() }
            .padding(horizontal = 10.dp, vertical = 6.dp), contentAlignment = Alignment.Center) {
            Text(text, color = INK, fontSize = 11.sp, fontWeight = FontWeight.Bold)
        }
    }

    @Composable
    private fun Stepper(name: String, value: String, minus: () -> Unit, plus: () -> Unit) {
        Row(Modifier.fillMaxWidth(), verticalAlignment = Alignment.CenterVertically, horizontalArrangement = Arrangement.SpaceBetween) {
            Button(onClick = minus, modifier = Modifier.size(32.dp), colors = ButtonDefaults.secondaryButtonColors()) { Text("−", fontSize = 16.sp) }
            Column(horizontalAlignment = Alignment.CenterHorizontally) {
                Text(value, color = INK, fontSize = 16.sp, fontWeight = FontWeight.Bold)
                Text(name, color = MUTED, fontSize = 10.sp)
            }
            Button(onClick = plus, modifier = Modifier.size(32.dp), colors = ButtonDefaults.secondaryButtonColors()) { Text("+", fontSize = 16.sp) }
        }
    }

    // ---------------- nova fase ----------------

    /** quarta tela: a afirmação, para reler e afirmar */
    @Composable
    private fun PhaseScreen(onExit: () -> Unit) {
        BackHandler { onExit() }
        var nowMs by remember { mutableLongStateOf(Api.now()) }
        LaunchedEffect(Unit) { while (true) { nowMs = Api.now(); delay(1000) } }
        val ctx = this@MainActivity
        val ph = phase
        val start = ph?.optLong("start", 0L) ?: 0L
        val col = modeColor("focus")

        fun save(block: suspend (String) -> JSONObject) {
            val tk = token ?: return
            lifecycleScope.launch {
                try { phase = block(tk); Surfaces.update(ctx, timer, Store.lastTask(ctx)) } catch (e: Exception) { error = "Não consegui salvar" }
            }
        }

        if (start <= 0L) {
            Column(Modifier.fillMaxSize().padding(horizontal = 22.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
                Text("Nova fase", color = col, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                Text("Conte os dias desde que você começou.", color = INK, fontSize = 13.sp, textAlign = TextAlign.Center)
                Spacer(Modifier.height(10.dp))
                Chip(onClick = { Haptics.click(ctx); save { tk -> Logic.startPhase(tk, ph) } }, label = { Text("Começar agora") },
                    colors = ChipDefaults.primaryChipColors(backgroundColor = col, contentColor = Color.White))
            }
            return
        }


        if (start > nowMs) {
            val left = (start - nowMs + 999L) / 1000L
            val ld = left / 86_400L
            val lhms = String.format("%02d:%02d:%02d", (left / 3600) % 24, (left / 60) % 60, left % 60)
            val c0 = java.util.Calendar.getInstance(); c0.timeInMillis = start - Api.skew
            val at = String.format("%02d/%02d às %02d:%02d", c0.get(java.util.Calendar.DAY_OF_MONTH), c0.get(java.util.Calendar.MONTH) + 1,
                c0.get(java.util.Calendar.HOUR_OF_DAY), c0.get(java.util.Calendar.MINUTE))
            val nm = ph?.optString("name")?.takeIf { it.isNotBlank() } ?: "Nova fase"
            Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
                Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.padding(horizontal = 20.dp)) {
                    Text(nm, color = col, fontSize = 11.sp, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    Text("começa em", color = MUTED, fontSize = 11.sp, fontWeight = FontWeight.Bold)
                    if (ld > 0) Text("$ld ${if (ld == 1L) "dia" else "dias"}", color = INK, fontSize = 20.sp, fontWeight = FontWeight.Bold)
                    Text(lhms, color = INK, fontSize = if (ld > 0) 18.sp else 30.sp, fontWeight = FontWeight.Bold)
                    Text(at, color = MUTED, fontSize = 10.sp)
                }
            }
            return
        }

        // tempo corrido desde o começo da fase: dias, horas, minutos e segundos, ao vivo
        val el = maxOf(0L, nowMs - start) / 1000L
        val dd = el / 86_400L; val hh = (el / 3600L) % 24; val mm = (el / 60L) % 60; val ss = el % 60
        val day = phaseDay(start - Api.skew, nowMs - Api.skew)
        val c = java.util.Calendar.getInstance(); c.timeInMillis = start - Api.skew
        val since = String.format("desde %02d/%02d/%02d", c.get(java.util.Calendar.DAY_OF_MONTH), c.get(java.util.Calendar.MONTH) + 1, c.get(java.util.Calendar.YEAR) % 100)
        val name = ph?.optString("name")?.takeIf { it.isNotBlank() } ?: "Nova fase"
        // arco: caminho até o próximo marco (em dias); a bolinha dá a volta a cada minuto
        val miles = longArrayOf(1, 3, 7, 14, 21, 30, 45, 60, 90, 120, 180, 270, 365, 500, 730, 1000, 1095, 1825)
        val nx = miles.firstOrNull { it > day }
        val pv = miles.lastOrNull { it <= day } ?: 0L
        val prog = if (nx == null) 1f else ((el / 86_400f - pv).coerceAtLeast(0f) / (nx - pv).toFloat()).coerceIn(0f, 1f)
        val nxTxt = when (nx) { null -> "todos os marcos"; 365L -> "próximo: 1 ano"; 730L -> "próximo: 2 anos"; 1095L -> "próximo: 3 anos"; 1825L -> "próximo: 5 anos"; else -> "próximo: dia $nx" }

        Box(Modifier.fillMaxSize(), contentAlignment = Alignment.Center) {
            // como no app: o anel mostra quanto falta para o próximo marco
            RingArc(360f * prog, col, false)
            CircleFit(31.dp) {
                Text(name, color = col, fontSize = 11.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis, modifier = Modifier.widthIn(max = 110.dp))
                Text("DIA", color = MUTED, fontSize = 10.sp, fontWeight = FontWeight.SemiBold, letterSpacing = 1.sp)
                Text("$day", color = Color.White, fontSize = 52.sp, fontWeight = FontWeight.SemiBold, lineHeight = 54.sp, letterSpacing = (-1).sp,
                    style = androidx.wear.compose.material.LocalTextStyle.current.copy(fontFeatureSettings = "tnum"))
                // o tempo exato, contando ao vivo
                Text(String.format("%dd %02dh %02dm %02ds", dd, hh, mm, ss), color = INK, fontSize = 13.sp, fontWeight = FontWeight.Medium,
                    style = androidx.wear.compose.material.LocalTextStyle.current.copy(fontFeatureSettings = "tnum"))
                Spacer(Modifier.height(4.dp))
                Text(nxTxt, color = MUTED, fontSize = 10.sp, maxLines = 1)
            }
        }
    }

    @Composable
    private fun PairScreen() {
        var code by remember { mutableStateOf("") }
        var msg by remember { mutableStateOf<String?>(null) }
        val scope = rememberCoroutineScope()
        Column(Modifier.fillMaxSize().padding(top = 18.dp), horizontalAlignment = Alignment.CenterHorizontally) {
            Text("Conectar CapiFoco", color = INK, fontSize = 12.sp, fontWeight = FontWeight.Bold)
            Text(code.padEnd(6, '•'), color = modeColor("focus"), fontSize = 22.sp, fontWeight = FontWeight.Bold, letterSpacing = 3.sp)
            msg?.let { Text(it, color = Color(0xFFF2867E), fontSize = 9.sp, textAlign = TextAlign.Center) }
            Spacer(Modifier.height(2.dp))
            val rows = listOf(listOf("1", "2", "3"), listOf("4", "5", "6"), listOf("7", "8", "9"), listOf("⌫", "0", "OK"))
            rows.forEach { r ->
                Row(horizontalArrangement = Arrangement.spacedBy(4.dp)) {
                    r.forEach { k ->
                        Box(
                            Modifier.size(width = 40.dp, height = 28.dp).clip(CircleShape)
                                .background(if (k == "OK") modeColor("focus") else SURF2)
                                .clickable {
                                    when (k) {
                                        "⌫" -> code = code.dropLast(1)
                                        "OK" -> if (code.length == 6) scope.launch {
                                            msg = "Conectando…"
                                            try {
                                                val tk = Api.claimPair(code)
                                                Store.setToken(this@MainActivity, tk); token = tk; msg = null
                                                Store.setFcmSent(this@MainActivity, null); Push.init(this@MainActivity)
                                                refresh(full = true)
                                            } catch (e: Exception) {
                                                msg = when {
                                                    e.message?.contains("muitas_tentativas") == true -> "Muitas tentativas. Espere 15 min"
                                                    e.message?.contains("codigo_invalido") == true -> "Código inválido ou vencido"
                                                    else -> "Sem conexão"
                                                }
                                                code = ""
                                            }
                                        }
                                        else -> if (code.length < 6) code += k
                                    }
                                },
                            contentAlignment = Alignment.Center
                        ) { Text(k, color = if (k == "OK") BG else INK, fontSize = 13.sp, fontWeight = FontWeight.Bold) }
                    }
                }
                Spacer(Modifier.height(4.dp))
            }
            Spacer(Modifier.width(1.dp))
        }
    }
}
