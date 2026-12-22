package app.capifoco.phone

import android.annotation.SuppressLint
import android.content.Intent
import android.net.Uri
import android.os.Bundle
import android.os.PowerManager
import android.provider.Settings
import androidx.activity.ComponentActivity
import androidx.activity.compose.setContent
import androidx.activity.result.contract.ActivityResultContracts
import androidx.compose.foundation.Image
import androidx.compose.foundation.background
import androidx.compose.foundation.border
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
import androidx.compose.foundation.layout.statusBarsPadding
import androidx.compose.foundation.layout.navigationBarsPadding
import androidx.compose.foundation.layout.width
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.shape.CircleShape
import androidx.compose.foundation.shape.RoundedCornerShape
import androidx.compose.foundation.text.KeyboardOptions
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Button
import androidx.compose.material3.ButtonDefaults
import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.OutlinedButton
import androidx.compose.material3.OutlinedTextField
import androidx.compose.material3.OutlinedTextFieldDefaults
import androidx.compose.material3.Text
import androidx.compose.material3.darkColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.getValue
import androidx.compose.runtime.mutableIntStateOf
import androidx.compose.runtime.mutableStateOf
import androidx.compose.runtime.remember
import androidx.compose.runtime.rememberCoroutineScope
import androidx.compose.runtime.setValue
import androidx.compose.ui.Alignment
import androidx.compose.ui.Modifier
import androidx.compose.ui.draw.clip
import androidx.compose.ui.graphics.Color
import androidx.compose.ui.res.painterResource
import androidx.compose.ui.text.font.FontWeight
import androidx.compose.ui.text.input.KeyboardType
import androidx.compose.ui.unit.dp
import androidx.compose.ui.unit.sp
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.PermissionController
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.launch
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale

private val BG = Color(0xFF030B07)
private val SURF = Color(0xFF0D2018)
private val SURF2 = Color(0x1FFFFFFF)
private val LINE = Color(0xFF263931)
private val INK = Color(0xFFEFF8F4)
private val MUTED = Color(0xFF879A91)
private val BLUE = Color(0xFF008862)
private val LIGHT = Color(0xFF70B98A)
private val OK = Color(0xFF3EE0B0)
private val WARN = Color(0xFFF0B45B)

class HealthActivity : ComponentActivity() {
    private var tick by mutableIntStateOf(0)
    private var granted by mutableStateOf<Set<String>>(emptySet())
    private var samsungOk by mutableStateOf(false)
    private var busy by mutableStateOf(false)

    private val askHealth = registerForActivityResult(PermissionController.createRequestPermissionResultContract()) {
        refresh(); if (it.containsAll(Health.READ)) syncNow()
    }

    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        Sync.schedule(this)
        setContent {
            MaterialTheme(colorScheme = darkColorScheme(primary = BLUE, background = BG, surface = SURF, onSurface = INK)) {
                Screen()
            }
        }
    }

    override fun onResume() {
        super.onResume()
        refresh()
        if (Store.token(this) != null && Health.available(this)) syncNow()
    }

    private fun refresh() {
        lifecycleScope.launch {
            granted = runCatching { Health.granted(this@HealthActivity) }.getOrDefault(emptySet())
            samsungOk = Samsung.hasPermission(this@HealthActivity)
            tick++
        }
    }

    private fun syncNow() {
        if (busy) return
        busy = true
        lifecycleScope.launch {
            Sync.run(this@HealthActivity)
            busy = false
            tick++
        }
    }

    private fun openHealthConnect() {
        val status = HealthConnectClient.getSdkStatus(this)
        val i = if (status == HealthConnectClient.SDK_AVAILABLE) Intent(HealthConnectClient.ACTION_HEALTH_CONNECT_SETTINGS)
        else Intent(Intent.ACTION_VIEW, Uri.parse("market://details?id=com.google.android.apps.healthdata&url=healthconnect%3A%2F%2Fonboarding"))
        runCatching { startActivity(i) }
    }

    @SuppressLint("BatteryLife")
    private fun askBattery() {
        runCatching { startActivity(Intent(Settings.ACTION_REQUEST_IGNORE_BATTERY_OPTIMIZATIONS, Uri.parse("package:$packageName"))) }
            .onFailure { runCatching { startActivity(Intent(Settings.ACTION_IGNORE_BATTERY_OPTIMIZATION_SETTINGS)) } }
    }

    private fun batteryFree(): Boolean = (getSystemService(POWER_SERVICE) as PowerManager).isIgnoringBatteryOptimizations(packageName)

    @Composable
    private fun Screen() {
        val scope = rememberCoroutineScope()
        @Suppress("UNUSED_VARIABLE") val t = tick
        val token = Store.token(this)
        val hcOk = Health.available(this)
        val hasRead = granted.containsAll(Health.READ)
        val hasBg = Health.BACKGROUND in granted
        Column(
            Modifier.fillMaxSize().background(BG).background(androidx.compose.ui.graphics.Brush.radialGradient(listOf(Color(0x991F4FE0), Color.Transparent), center = androidx.compose.ui.geometry.Offset(0f, 0f), radius = 1300f)).background(androidx.compose.ui.graphics.Brush.radialGradient(listOf(Color(0x666A3FF0), Color.Transparent), center = androidx.compose.ui.geometry.Offset(1200f, 1100f), radius = 1100f)).verticalScroll(rememberScrollState())
                .statusBarsPadding().navigationBarsPadding().padding(horizontal = 18.dp, vertical = 14.dp),
            verticalArrangement = Arrangement.spacedBy(14.dp)
        ) {
            Row(verticalAlignment = Alignment.CenterVertically) {
                Image(painterResource(R.mipmap.ic_launcher), null, Modifier.size(44.dp).clip(CircleShape))
                Spacer(Modifier.width(12.dp))
                Column {
                    Text("CapiFoco Saúde", color = INK, fontSize = 22.sp, fontWeight = FontWeight.Bold)
                    Text("Galaxy Watch + Garmin → seu CapiFoco", color = MUTED, fontSize = 13.sp)
                }
            }

            if (token == null) {
                var code by remember { mutableStateOf("") }
                var err by remember { mutableStateOf<String?>(null) }
                Card("1 · Conectar à sua conta") {
                    Text("No site do CapiFoco, abra Ajustes → Relógios → Gerar código e digite aqui.", color = MUTED, fontSize = 14.sp)
                    Spacer(Modifier.height(10.dp))
                    OutlinedTextField(
                        value = code, onValueChange = { v -> code = v.filter { it.isDigit() }.take(6); err = null },
                        label = { Text("Código de 6 dígitos") }, singleLine = true,
                        keyboardOptions = KeyboardOptions(keyboardType = KeyboardType.Number),
                        colors = OutlinedTextFieldDefaults.colors(focusedTextColor = INK, unfocusedTextColor = INK, focusedBorderColor = BLUE, unfocusedBorderColor = LINE),
                        modifier = Modifier.fillMaxWidth()
                    )
                    err?.let { Text(it, color = WARN, fontSize = 13.sp, modifier = Modifier.padding(top = 6.dp)) }
                    Spacer(Modifier.height(10.dp))
                    Primary("Conectar", enabled = code.length == 6 && !busy) {
                        busy = true
                        scope.launch {
                            runCatching { Api.pair(code) }
                                .onSuccess { Store.setToken(this@HealthActivity, it); tick++ }
                                .onFailure { err = "Código inválido ou expirado. Gere outro no site." }
                            busy = false
                        }
                    }
                }
            } else {
                Card("Conta") {
                    Row(verticalAlignment = Alignment.CenterVertically) {
                        Dot(OK); Spacer(Modifier.width(8.dp))
                        Text("Conectado ao seu CapiFoco", color = INK, fontSize = 15.sp, modifier = Modifier.weight(1f))
                        Text("Desconectar", color = MUTED, fontSize = 13.sp,
                            modifier = Modifier.clip(RoundedCornerShape(8.dp)).clickable { Store.setToken(this@HealthActivity, null); tick++ }.padding(6.dp))
                    }
                }
            }

            Card("Permissões") {
                Step("Health Connect", if (!hcOk) "Instale ou atualize o Health Connect" else if (hasRead) "Leitura liberada" else "Falta liberar a leitura", hcOk && hasRead)
                if (!hcOk) Secondary("Abrir Health Connect") { openHealthConnect() }
                else if (!hasRead || !hasBg) Primary("Liberar dados de saúde") { askHealth.launch(Health.READ + Health.BACKGROUND) }
                Spacer(Modifier.height(4.dp))
                Step("Ler com o app fechado", if (hasBg) "Ligado: sincroniza de hora em hora" else "Desligado: só sincroniza com o app aberto", hasBg)
                Step("Bateria sem restrição", if (batteryFree()) "Ok: o sistema não vai pausar o app" else "O HyperOS pode pausar a sincronização", batteryFree())
                if (!batteryFree()) Secondary("Liberar bateria") { askBattery() }
                Spacer(Modifier.height(4.dp))
                if (Samsung.SDK) {
                    Step("Samsung Health (nota do sono)", if (samsungOk) "Liberado" else "Falta liberar", samsungOk)
                    if (!samsungOk) Secondary("Liberar Samsung Health") {
                        scope.launch { samsungOk = Samsung.request(this@HealthActivity); if (samsungOk) syncNow() }
                    }
                } else {
                    Step("Nota do sono do Galaxy", "Precisa do kit da Samsung neste app (veja o passo a passo)", false)
                }
                Spacer(Modifier.height(6.dp))
                Text("Confira no Health Connect se o Samsung Health e o Garmin Connect estão gravando os dados (Health Connect → Permissões de apps).",
                    color = MUTED, fontSize = 12.5.sp)
                Secondary("Abrir Health Connect") { openHealthConnect() }
            }

            Today()

            Card("Sincronização") {
                val last = Store.lastSync(this@HealthActivity)
                Text(if (last == 0L) "Ainda não sincronizou" else "Última: " + SimpleDateFormat("dd/MM 'às' HH:mm", Locale("pt", "BR")).format(Date(last)),
                    color = INK, fontSize = 15.sp)
                Store.lastMsg(this@HealthActivity).takeIf { it.isNotBlank() }?.let { Text(it, color = MUTED, fontSize = 13.sp) }
                Spacer(Modifier.height(8.dp))
                Primary(if (busy) "Sincronizando…" else "Sincronizar agora", enabled = !busy && token != null && hasRead) { syncNow() }
            }
            Card("Foco no celular") {
                // Não perturbe só enquanto o foco roda: notificações e ligações ficam para a pausa
                val nm = getSystemService(android.app.NotificationManager::class.java)
                val dndOk = nm.isNotificationPolicyAccessGranted
                Step("Não perturbe durante o foco", if (!dndOk) "Toque para permitir" else if (Prefs.dnd(this@HealthActivity)) "Ligado" else "Desligado", dndOk && Prefs.dnd(this@HealthActivity))
                if (!dndOk) Secondary("Permitir controle do Não perturbe") { runCatching { startActivity(Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS)) } }
                else Secondary(if (Prefs.dnd(this@HealthActivity)) "Desligar" else "Ligar") { Prefs.setDnd(this@HealthActivity, !Prefs.dnd(this@HealthActivity)); tick++ }
            }
            Spacer(Modifier.height(10.dp))
        }
    }

    /** resumo de hoje: junta as fontes do mesmo jeito que o site */
    @Composable
    private fun Today() {
        val raw = Store.today(this) ?: return
        val j = runCatching { JSONObject(raw) }.getOrNull() ?: return
        val o = j.optJSONObject("hc")?.optJSONObject("o") ?: JSONObject()
        val sam = j.optJSONObject("samsung")
        val bins = HashMap<String, Long>()
        val who = LinkedHashSet<String>()
        for (src in o.keys()) {
            val b = o.getJSONObject(src).optJSONObject("bins") ?: continue
            for (k in b.keys()) { val v = b.getLong(k); if (v > (bins[k] ?: 0L)) bins[k] = v }
            who += src
        }
        val steps = bins.values.sum()
        var sleepSrc: String? = null; var sleepMin = 0
        for (src in o.keys()) { val m = o.getJSONObject(src).optJSONObject("sleep")?.optInt("min") ?: 0; if (m > sleepMin) { sleepMin = m; sleepSrc = src } }
        val score = if (sleepSrc == "galaxy") sam?.optJSONObject("sleep")?.optInt("score", -1)?.takeIf { it >= 0 } else null
        var rest: Int? = null
        for (src in o.keys()) o.getJSONObject(src).optInt("rest", -1).takeIf { it > 0 }?.let { rest = if (rest == null) it else minOf(rest!!, it) }
        val ex = ArrayList<String>()
        for (src in o.keys()) o.getJSONObject(src).optJSONArray("ex")?.let { a ->
            for (i in 0 until a.length()) { val e = a.getJSONObject(i); ex += e.optString("t") + " · " + e.optInt("min") + " min" + (if (e.has("m")) " · " + String.format(Locale("pt", "BR"), "%.1f km", e.optInt("m") / 1000.0) else "") + "  (" + label(src) + ")" }
        }
        Card("Hoje") {
            Row(horizontalArrangement = Arrangement.spacedBy(10.dp), modifier = Modifier.fillMaxWidth()) {
                Stat("Passos", if (steps > 0) String.format(Locale("pt", "BR"), "%,d", steps) else "—", Modifier.weight(1f))
                Stat("Sono", if (sleepMin > 0) "${sleepMin / 60}h${String.format("%02d", sleepMin % 60)}" + (score?.let { " · $it" } ?: "") else "—", Modifier.weight(1f))
                Stat("FC repouso", rest?.let { "$it bpm" } ?: "—", Modifier.weight(1f))
            }
            if (who.isNotEmpty()) Text("Fontes: " + who.joinToString(" · ") { label(it) }, color = MUTED, fontSize = 12.5.sp, modifier = Modifier.padding(top = 8.dp))
            ex.forEach { Text("• $it", color = INK, fontSize = 13.5.sp, modifier = Modifier.padding(top = 4.dp)) }
        }
    }

    private fun label(src: String) = when (src) { "galaxy" -> "Galaxy Watch"; "garmin" -> "Garmin"; else -> "Celular" }
}

@Composable
private fun Card(title: String, content: @Composable () -> Unit) {
    Column(Modifier.fillMaxWidth().clip(RoundedCornerShape(24.dp)).background(androidx.compose.ui.graphics.Brush.linearGradient(listOf(Color.White.copy(alpha = .12f), Color.White.copy(alpha = .035f), Color.White.copy(alpha = .07f))))
        .border(1.dp, androidx.compose.ui.graphics.Brush.linearGradient(listOf(Color.White.copy(alpha = .5f), Color.White.copy(alpha = .05f), Color.White.copy(alpha = .2f))), RoundedCornerShape(24.dp)).padding(18.dp)) {
        Text(title.uppercase(), color = MUTED, fontSize = 12.sp, fontWeight = FontWeight.SemiBold, letterSpacing = 0.8.sp)
        Spacer(Modifier.height(10.dp))
        content()
    }
}

@Composable
private fun Step(title: String, sub: String, ok: Boolean) {
    Row(Modifier.padding(vertical = 5.dp), verticalAlignment = Alignment.CenterVertically) {
        Dot(if (ok) OK else WARN)
        Spacer(Modifier.width(10.dp))
        Column {
            Text(title, color = INK, fontSize = 15.sp, fontWeight = FontWeight.Medium)
            Text(sub, color = MUTED, fontSize = 12.5.sp)
        }
    }
}

@Composable
private fun Dot(c: Color) = Box(Modifier.size(10.dp).clip(CircleShape).background(c))

@Composable
private fun Stat(label: String, value: String, modifier: Modifier) {
    Column(modifier.clip(RoundedCornerShape(18.dp)).background(SURF2).padding(14.dp)) {
        Text(label, color = MUTED, fontSize = 12.sp)
        Spacer(Modifier.height(2.dp))
        Text(value, color = INK, fontSize = 19.sp, fontWeight = FontWeight.Bold, letterSpacing = (-0.3).sp)
    }
}

@Composable
private fun Primary(text: String, enabled: Boolean = true, onClick: () -> Unit) {
    val grad = androidx.compose.ui.graphics.Brush.linearGradient(listOf(Color(0xFF70B98A), BLUE, Color(0xFF008266)))
    Button(onClick, enabled = enabled, modifier = Modifier.fillMaxWidth().height(52.dp).padding(top = 4.dp)
        .clip(RoundedCornerShape(999.dp)).then(if (enabled) Modifier.background(grad) else Modifier), shape = RoundedCornerShape(999.dp),
        colors = ButtonDefaults.buttonColors(containerColor = Color.Transparent, contentColor = Color.White, disabledContainerColor = SURF2, disabledContentColor = MUTED)) {
        Text(text, fontWeight = FontWeight.SemiBold, fontSize = 15.sp)
    }
}

@Composable
private fun Secondary(text: String, onClick: () -> Unit) {
    OutlinedButton(onClick, modifier = Modifier.fillMaxWidth().padding(top = 4.dp), shape = RoundedCornerShape(999.dp),
        colors = ButtonDefaults.outlinedButtonColors(contentColor = LIGHT)) {
        Text(text, fontWeight = FontWeight.SemiBold)
    }
}
