package app.capifoco.wear

import android.app.Activity
import android.content.pm.PackageManager
import androidx.activity.compose.BackHandler
import androidx.compose.foundation.background
import androidx.compose.foundation.clickable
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
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableLongStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.foundation.gestures.detectTapGestures
import androidx.compose.ui.input.pointer.pointerInput
import androidx.compose.ui.graphics.graphicsLayer
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.platform.LocalContext
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.style.TextAlign
import androidx.compose.ui.text.style.TextOverflow
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.wear.compose.foundation.lazy.ScalingLazyColumn
import androidx.wear.compose.foundation.lazy.rememberScalingLazyListState
import androidx.wear.compose.material.Chip
import androidx.wear.compose.material.ChipDefaults
import androidx.wear.compose.material.CircularProgressIndicator
import androidx.wear.compose.material.Text
import kotlinx.coroutines.delay
import org.json.JSONArray
import org.json.JSONObject

private val F_INK = Color(0xFFE6EAF2)
private val F_MUTED = Color(0xFF879A91)
private val F_BRAND = Color(0xFF008862)
private val F_LIGHT = Color(0xFF70B98A)
private val F_HOT = Color(0xFFFF7A45)
private val F_SURF = Color(0xFF0E2119)
private val F_TRACK = Color(0xFF21352C)

private fun kgTxt(v: Double): String = if (kotlin.math.abs(v - Math.round(v)) < 0.05) Math.round(v).toString() else String.format("%.1f", v)
private fun mmss(ms: Long): String { val s = maxOf(0L, ms / 1000); return if (s >= 3600) String.format("%d:%02d:%02d", s / 3600, (s / 60) % 60, s % 60) else String.format("%d:%02d", s / 60, s % 60) }

/** corridas prontas: nome, aquecer (min), repetições, forte (s), leve (s), soltar (min) */
private val RUNS = listOf(
    arrayOf<Any>("Corrida livre", 0, 0, 0, 0, 0),
    arrayOf<Any>("6x 2min / 1min", 8, 6, 120, 60, 5),
    arrayOf<Any>("Tiros 10x 1/1", 10, 10, 60, 60, 5),
    arrayOf<Any>("Ritmo 20 min", 10, 1, 1200, 0, 5)
)

/** página "Atividades": troca rápida entre musculação, corrida, respiração e foco (gire a coroa ou toque) */
@Composable
fun TrainPage(onLift: () -> Unit, onRun: () -> Unit, onBreath: () -> Unit = {}, onFocus: () -> Unit = {}) {
    val ctx = LocalContext.current
    LaunchedEffect(Unit) { Store.token(ctx)?.let { tk -> runCatching { Api.fitGet(tk); Api.fitFlush() } } }
    Column(Modifier.fillMaxSize().padding(horizontal = 22.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
        Text("Atividades", color = F_MUTED, fontSize = 12.sp, fontWeight = FontWeight.SemiBold)
        Spacer(Modifier.height(8.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Tile("Musculação", F_BRAND, Modifier.weight(1f)) { Haptics.click(ctx); onLift() }
            Tile("Corrida", Color(0xFF4C926A), Modifier.weight(1f)) { Haptics.click(ctx); onRun() }
        }
        Spacer(Modifier.height(8.dp))
        Row(horizontalArrangement = Arrangement.spacedBy(8.dp)) {
            Tile("Respirar", F_SURF, Modifier.weight(1f)) { Haptics.click(ctx); onBreath() }
            Tile("Foco", F_SURF, Modifier.weight(1f)) { Haptics.click(ctx); onFocus() }
        }
    }
}

@Composable
private fun Tile(label: String, bg: Color, modifier: Modifier, onClick: () -> Unit) {
    var down by remember { mutableStateOf(false) }
    val sc by androidx.compose.animation.core.animateFloatAsState(if (down) .93f else 1f, androidx.compose.animation.core.spring(dampingRatio = .5f), label = "tile")
    Box(modifier.height(52.dp).graphicsLayer { scaleX = sc; scaleY = sc }.clip(RoundedCornerShape(18.dp)).background(bg)
        .pointerInput(Unit) { detectTapGestures(onPress = { down = true; tryAwaitRelease(); down = false }, onTap = { onClick() }) },
        contentAlignment = Alignment.Center) {
        Text(label, color = Color.White, fontSize = 13.sp, fontWeight = FontWeight.SemiBold, maxLines = 1)
    }
}

@Composable
private fun BigBtn(label: String, bg: Color, onClick: () -> Unit) {
    Box(Modifier.fillMaxWidth().height(46.dp).clip(RoundedCornerShape(23.dp)).background(bg).clickable { onClick() }, contentAlignment = Alignment.Center) {
        Text(label, color = Color.White, fontSize = 15.sp, fontWeight = FontWeight.SemiBold)
    }
}

/** lista das fichas montadas no celular/site */
@Composable
fun LiftPick(onBack: () -> Unit, onStart: () -> Unit) {
    BackHandler { onBack() }
    val ctx = LocalContext.current
    var data by remember { mutableStateOf(Api.fitCached()) }
    LaunchedEffect(Unit) { Store.token(ctx)?.let { tk -> runCatching { data = Api.fitGet(tk) } } }
    val w = data?.optJSONArray("w") ?: JSONArray()
    val state = rememberScalingLazyListState()
    ScalingLazyColumn(state = state, modifier = Modifier.fillMaxSize()) {
        item { Text("Musculação", color = F_BRAND, fontSize = 13.sp, fontWeight = FontWeight.Bold) }
        if (w.length() == 0) item {
            Text("Monte suas fichas no celular, no iPad ou no PC (Saúde › Musculação).", color = F_MUTED, fontSize = 12.sp, textAlign = TextAlign.Center, modifier = Modifier.padding(horizontal = 12.dp))
        }
        for (i in 0 until w.length()) {
            val wk = w.getJSONObject(i)
            item {
                Chip(onClick = {
                    Haptics.click(ctx)
                    FitSession.startLift(ctx, wk, data?.optJSONObject("last") ?: JSONObject())
                    onStart()
                }, label = { Text(wk.optString("n"), maxLines = 1, overflow = TextOverflow.Ellipsis) },
                    secondaryLabel = { Text("${wk.optJSONArray("ex")?.length() ?: 0} exercícios") },
                    colors = ChipDefaults.secondaryChipColors(backgroundColor = F_SURF), modifier = Modifier.fillMaxWidth())
            }
        }
    }
}

/** tela do treino de musculação: carga e repetições na coroa/botões, descanso automático */
@Composable
fun LiftScreen(onExit: () -> Unit) {
    val ctx = LocalContext.current
    val s = FitSession
    var ask by remember { mutableStateOf(false) }
    var nowMs by remember { mutableLongStateOf(System.currentTimeMillis()) }
    LaunchedEffect(Unit) { while (true) { nowMs = System.currentTimeMillis(); delay(250) } }
    BackHandler { if (s.phase.value == "done") { s.finish(ctx, true); onExit() } else ask = !ask }
    if (s.mode.value != "lift") { LaunchedEffect(Unit) { onExit() }; return }

    if (ask) {
        Column(Modifier.fillMaxSize().padding(horizontal = 20.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
            Text("Encerrar o treino?", color = F_INK, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
            Spacer(Modifier.height(8.dp))
            BigBtn("Salvar e sair", F_BRAND) { s.finish(ctx, true); onExit() }
            Spacer(Modifier.height(6.dp))
            BigBtn("Continuar", F_SURF) { ask = false }
            Spacer(Modifier.height(6.dp))
            Text("Descartar", color = F_HOT, fontSize = 12.sp, modifier = Modifier.clickable { s.finish(ctx, false); onExit() }.padding(6.dp))
        }
        return
    }

    when (s.phase.value) {
        "done" -> {
            var vol = 0.0
            for (i in 0 until s.sets.length()) { val o = s.sets.getJSONObject(i); vol += o.optDouble("kg") * o.optInt("reps") }
            Column(Modifier.fillMaxSize().padding(horizontal = 22.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
                Text("Treino concluído", color = F_BRAND, fontSize = 14.sp, fontWeight = FontWeight.Bold)
                Text("${s.nSets.intValue} séries", color = F_INK, fontSize = 26.sp, fontWeight = FontWeight.SemiBold)
                Text("${vol.toInt()} kg levantados", color = F_MUTED, fontSize = 12.sp)
                Spacer(Modifier.height(8.dp))
                BigBtn("Salvar", F_BRAND) { s.finish(ctx, true); onExit() }
            }
        }
        "rest" -> {
            val left = s.restEnd.longValue - nowMs
            val frac = (1f - left.toFloat() / (s.restLen * 1000f)).coerceIn(0f, 1f)
            Box(Modifier.fillMaxSize().clickable { s.phase.value = "work" }, contentAlignment = Alignment.Center) {
                CircularProgressIndicator(progress = frac, modifier = Modifier.fillMaxSize().padding(3.dp), indicatorColor = F_LIGHT, trackColor = F_TRACK, strokeWidth = 5.dp)
                Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.padding(horizontal = 26.dp)) {
                    Text("Descanso", color = F_LIGHT, fontSize = 12.sp, fontWeight = FontWeight.Bold)
                    Text(mmss(left + 999), color = F_INK, fontSize = 40.sp, fontWeight = FontWeight.SemiBold)
                    val e = s.exList.optJSONArray(s.ei.intValue)
                    Text("Próxima: série ${s.si.intValue}/${e?.optInt(1) ?: 0}", color = F_MUTED, fontSize = 11.sp)
                    Text(s.exName(), color = F_MUTED, fontSize = 11.sp, maxLines = 1, overflow = TextOverflow.Ellipsis)
                    Text("toque para pular", color = F_MUTED.copy(alpha = .6f), fontSize = 9.sp)
                }
            }
        }
        else -> {
            val e = s.exList.optJSONArray(s.ei.intValue) ?: return
            Column(Modifier.fillMaxSize().padding(horizontal = 18.dp, vertical = 14.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
                Text("${s.ei.intValue + 1}/${s.exList.length()} · série ${s.si.intValue}/${e.optInt(1)}", color = F_MUTED, fontSize = 11.sp)
                Text(e.optString(0), color = F_INK, fontSize = 14.sp, fontWeight = FontWeight.SemiBold, maxLines = 1, overflow = TextOverflow.Ellipsis, textAlign = TextAlign.Center)
                Spacer(Modifier.height(4.dp))
                Row(verticalAlignment = Alignment.CenterVertically) {
                    Stepper("−") { s.adjust(-1) }
                    Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.width(92.dp)) {
                        Text(kgTxt(s.kg.doubleValue) + " kg", color = if (s.field.intValue == 0) F_BRAND else F_INK, fontSize = 22.sp, fontWeight = FontWeight.SemiBold,
                            modifier = Modifier.clickable { s.field.intValue = 0 })
                        Text("× ${s.reps.intValue}", color = if (s.field.intValue == 1) F_BRAND else F_INK, fontSize = 18.sp, fontWeight = FontWeight.Medium,
                            modifier = Modifier.clickable { s.field.intValue = 1 })
                    }
                    Stepper("+") { s.adjust(1) }
                }
                Spacer(Modifier.height(6.dp))
                Box(Modifier.size(width = 120.dp, height = 40.dp).clip(RoundedCornerShape(20.dp)).background(F_BRAND).clickable { s.setDone(ctx) }, contentAlignment = Alignment.Center) {
                    Text("Série feita", color = Color.White, fontSize = 14.sp, fontWeight = FontWeight.SemiBold)
                }
            }
        }
    }
}

@Composable
private fun Stepper(t: String, onClick: () -> Unit) {
    val ctx = LocalContext.current
    Box(Modifier.size(36.dp).clip(CircleShape).background(F_SURF).clickable { Haptics.click(ctx); onClick() }, contentAlignment = Alignment.Center) {
        Text(t, color = F_INK, fontSize = 20.sp, fontWeight = FontWeight.SemiBold)
    }
}

/** escolher a corrida: prontas + as montadas no celular */
@Composable
fun RunPick(onBack: () -> Unit, onStart: () -> Unit) {
    BackHandler { onBack() }
    val ctx = LocalContext.current
    val data = remember { Api.fitCached() }
    val r = data?.optJSONArray("r") ?: JSONArray()
    val perms = arrayOf(android.Manifest.permission.ACCESS_FINE_LOCATION, android.Manifest.permission.ACTIVITY_RECOGNITION) + HeartRate.PERMISSIONS
    fun go(name: String, w: Int, n: Int, on: Int, off: Int, c: Int) {
        Haptics.click(ctx)
        val miss = perms.filter { ctx.checkSelfPermission(it) != PackageManager.PERMISSION_GRANTED }
        if (miss.isNotEmpty() && ctx is Activity) ctx.requestPermissions(miss.toTypedArray(), 5)
        FitSession.startRun(ctx, name, w, n, on, off, c)
        onStart()
    }
    val state = rememberScalingLazyListState()
    ScalingLazyColumn(state = state, modifier = Modifier.fillMaxSize()) {
        item { Text("Corrida", color = F_BRAND, fontSize = 13.sp, fontWeight = FontWeight.Bold) }
        for (x in RUNS) item {
            Chip(onClick = { go(x[0] as String, x[1] as Int, x[2] as Int, x[3] as Int, x[4] as Int, x[5] as Int) },
                label = { Text(x[0] as String) }, secondaryLabel = { Text(if (x[2] == 0) "sem roteiro" else "${x[2]}x") },
                colors = ChipDefaults.secondaryChipColors(backgroundColor = F_SURF), modifier = Modifier.fillMaxWidth())
        }
        for (i in 0 until r.length()) {
            val p = r.getJSONObject(i)
            item {
                Chip(onClick = { go(p.optString("n"), p.optInt("w"), p.optInt("k"), p.optInt("on"), p.optInt("off"), p.optInt("c")) },
                    label = { Text(p.optString("n"), maxLines = 1, overflow = TextOverflow.Ellipsis) },
                    secondaryLabel = { Text("${p.optInt("k")}x ${mmss(p.optInt("on") * 1000L)} / ${mmss(p.optInt("off") * 1000L)}") },
                    colors = ChipDefaults.secondaryChipColors(backgroundColor = F_SURF), modifier = Modifier.fillMaxWidth())
            }
        }
    }
}

/** tela da corrida: passo atual em destaque, ritmo, distância e batimentos */
@Composable
fun RunScreen(onExit: () -> Unit) {
    val ctx = LocalContext.current
    val s = FitSession
    var menu by remember { mutableStateOf(false) }
    BackHandler { menu = !menu }
    if (s.mode.value != "run") { LaunchedEffect(Unit) { onExit() }; return }
    if (menu) {
        Column(Modifier.fillMaxSize().padding(horizontal = 20.dp), horizontalAlignment = Alignment.CenterHorizontally, verticalArrangement = Arrangement.Center) {
            BigBtn(if (s.paused.value) "Retomar" else "Pausar", F_SURF) { FitService.pause(ctx, !s.paused.value); menu = false }
            Spacer(Modifier.height(6.dp))
            BigBtn("Salvar e sair", F_BRAND) { s.finish(ctx, true); onExit() }
            Spacer(Modifier.height(4.dp))
            Text("Descartar", color = F_HOT, fontSize = 12.sp, modifier = Modifier.clickable { s.finish(ctx, false); onExit() }.padding(6.dp))
        }
        return
    }
    val t = s.activeMs.longValue
    var kind = 0
    var big = mmss(t)
    var top = s.runName
    var frac = 0f
    if (s.steps.isNotEmpty()) {
        if (s.cur.intValue < s.steps.size) {
            val st = s.steps[s.cur.intValue]
            kind = st[0]
            val left = st[1] * 1000L - (t - s.stepStart)
            big = mmss(left + 999)
            frac = ((t - s.stepStart).toFloat() / (st[1] * 1000f)).coerceIn(0f, 1f)
            val reps = s.steps.count { it[0] == 2 }; val rep = s.steps.take(s.cur.intValue + 1).count { it[0] == 2 }
            top = when (kind) { 1 -> "Aquecimento"; 2 -> "Forte $rep/$reps"; 3 -> "Leve $rep/$reps"; else -> "Soltando" }
        } else top = "Concluído · solte"
    }
    val col = when (kind) { 2 -> F_HOT; 3 -> F_LIGHT; else -> F_BRAND }
    val pace = if (s.speed.doubleValue > 0.5) mmss((1000.0 / s.speed.doubleValue * 1000).toLong()) else "--:--"
    Box(Modifier.fillMaxSize().clickable { FitService.pause(ctx, !s.paused.value); Haptics.click(ctx) }, contentAlignment = Alignment.Center) {
        if (s.steps.isNotEmpty()) CircularProgressIndicator(progress = frac, modifier = Modifier.fillMaxSize().padding(3.dp), indicatorColor = col, trackColor = F_TRACK, strokeWidth = 5.dp)
        Column(horizontalAlignment = Alignment.CenterHorizontally, modifier = Modifier.padding(horizontal = 24.dp)) {
            val err = s.error.value
            Text(when { err != null -> err; s.paused.value -> "PAUSADO"; s.runState.value == "starting" -> "Procurando GPS…"; else -> top },
                color = if (s.paused.value || err != null) F_MUTED else col, fontSize = 13.sp, fontWeight = FontWeight.Bold, maxLines = 1, overflow = TextOverflow.Ellipsis)
            Text(big, color = F_INK, fontSize = 38.sp, fontWeight = FontWeight.SemiBold)
            Row(horizontalArrangement = Arrangement.spacedBy(14.dp)) {
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(pace, color = F_INK, fontSize = 16.sp, fontWeight = FontWeight.Medium); Text("/km", color = F_MUTED, fontSize = 10.sp)
                }
                Column(horizontalAlignment = Alignment.CenterHorizontally) {
                    Text(String.format("%.2f", s.distM.doubleValue / 1000), color = F_INK, fontSize = 16.sp, fontWeight = FontWeight.Medium); Text("km", color = F_MUTED, fontSize = 10.sp)
                }
            }
            Text("♥ ${if (s.hr.intValue > 0) s.hr.intValue else "--"}" + if (s.steps.isNotEmpty()) "  ·  ${mmss(t)}" else "", color = Color(0xFFFF6B7A), fontSize = 12.sp)
        }
    }
}
