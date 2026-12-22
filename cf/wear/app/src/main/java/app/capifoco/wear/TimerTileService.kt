package app.capifoco.wear

import androidx.concurrent.futures.SuspendToFutureAdapter
import androidx.wear.protolayout.ActionBuilders
import androidx.wear.protolayout.ColorBuilders.argb
import androidx.wear.protolayout.DimensionBuilders.expand
import androidx.wear.protolayout.DimensionBuilders.dp
import androidx.wear.protolayout.material.Button
import androidx.wear.protolayout.material.ButtonColors
import androidx.wear.protolayout.LayoutElementBuilders
import androidx.wear.protolayout.ModifiersBuilders
import androidx.wear.protolayout.ResourceBuilders
import androidx.wear.protolayout.TimelineBuilders
import androidx.wear.protolayout.material.CircularProgressIndicator
import androidx.wear.protolayout.material.ProgressIndicatorColors
import androidx.wear.protolayout.material.Text
import androidx.wear.protolayout.material.Typography
import androidx.wear.protolayout.material.layouts.EdgeContentLayout
import androidx.wear.tiles.RequestBuilders
import androidx.wear.tiles.TileBuilders
import androidx.wear.tiles.TileService
import com.google.common.util.concurrent.ListenableFuture
import kotlinx.coroutines.Dispatchers
import org.json.JSONObject
import java.util.Calendar
import java.util.Locale

/** Cartão no mostrador (deslize para o lado): modo, minutos restantes e horário de término. */
class TimerTileService : TileService() {

    override fun onTileRequest(requestParams: RequestBuilders.TileRequest): ListenableFuture<TileBuilders.Tile> =
        SuspendToFutureAdapter.launchFuture(Dispatchers.IO) {
            Api.init(this@TimerTileService)
            val token = Store.token(this@TimerTileService)
            var t: JSONObject? = Store.lastTimer(this@TimerTileService)?.let { runCatching { JSONObject(it) }.getOrNull() }
            // com o push ligado, o relógio já recebe cada mudança: o bloco só lê o que está guardado (sem internet)
            if (token != null && !Api.hasPending() && !Push.enabled()) {
                runCatching { Api.get(token, Logic.C_ROOT, "timer")["timer"] }.getOrNull()?.let {
                    t = it; Store.setLastTimer(this@TimerTileService, it.toString())
                }
            }
            val root = layout(requestParams, t, token != null)
            // só atualiza sozinho a cada minuto enquanto o timer corre; parado, espera o app avisar
            val running = t?.optBoolean("running") == true
            TileBuilders.Tile.Builder()
                .setResourcesVersion("1")
                .setFreshnessIntervalMillis(if (running) 60_000L else 0L)
                .setTileTimeline(TimelineBuilders.Timeline.fromLayoutElement(root))
                .build()
        }

    override fun onTileResourcesRequest(requestParams: RequestBuilders.ResourcesRequest): ListenableFuture<ResourceBuilders.Resources> =
        SuspendToFutureAdapter.launchFuture(Dispatchers.IO) {
            ResourceBuilders.Resources.Builder().setVersion("1").build()
        }

    private fun color(mode: String): Int = when (mode) {
        "short" -> 0xFF9DBBFF.toInt()
        "long" -> 0xFF9DBBFF.toInt()
        else -> 0xFF12A46C.toInt()
    }

    private fun layout(req: RequestBuilders.TileRequest, t: JSONObject?, paired: Boolean): LayoutElementBuilders.LayoutElement {
        val dev = req.deviceConfiguration
        val mode = t?.optString("mode", "focus") ?: "focus"
        val running = t?.optBoolean("running") == true
        val rem = t?.let { maxOf(0L, Logic.remaining(it)) } ?: 0L
        val dur = t?.optLong("duration")?.takeIf { it > 0 } ?: 1L
        val progress = (1f - rem.toFloat() / dur.toFloat()).coerceIn(0f, 1f)
        val label = Surfaces.label(mode)
        val mins = Math.ceil(rem / 60000.0).toInt()
        val main = when {
            !paired -> "Conectar"
            else -> "$mins min"
        }
        val sub = when {
            !paired -> "abra o app"
            running -> {
                "até " + Surfaces.hhmm(t!!.optLong("endsAt") - Api.skew)
            }
            else -> "pausado"
        }
        val content = EdgeContentLayout.Builder(dev)
            .setEdgeContent(
                CircularProgressIndicator.Builder()
                    .setProgress(progress)
                    .setCircularProgressIndicatorColors(ProgressIndicatorColors(argb(color(mode)), argb(0xFF1C1C20.toInt())))
                    .build()
            )
            .setPrimaryLabelTextContent(
                Text.Builder(this, label).setTypography(Typography.TYPOGRAPHY_CAPTION1).setColor(argb(color(mode))).build()
            )
            .setContent(
                LayoutElementBuilders.Column.Builder()
                    .addContent(Text.Builder(this, main).setTypography(Typography.TYPOGRAPHY_DISPLAY3).setColor(argb(0xFFFFFFFF.toInt())).build())
                    .addContent(LayoutElementBuilders.Spacer.Builder().setHeight(dp(6f)).build())
                    .addContent(
                        if (paired) LayoutElementBuilders.Row.Builder()
                            // atalhos do bloco: respirar · play/pausa · nova fase (um toque, sem procurar no app)
                            .addContent(Button.Builder(this, toggleClick("breath")).setTextContent("Ar").setSize(dp(40f))
                                .setButtonColors(ButtonColors(argb(0xFF222226.toInt()), argb(0xFFFFFFFF.toInt()))).build())
                            .addContent(LayoutElementBuilders.Spacer.Builder().setWidth(dp(6f)).build())
                            .addContent(Button.Builder(this, toggleClick("toggle"))
                                .setTextContent(if (running) "❚❚" else "▶")
                                .setButtonColors(ButtonColors(argb(color(mode)), argb(0xFFFFFFFF.toInt())))
                                .build())
                            .addContent(LayoutElementBuilders.Spacer.Builder().setWidth(dp(6f)).build())
                            .addContent(Button.Builder(this, toggleClick("phase")).setTextContent("Fase").setSize(dp(40f))
                                .setButtonColors(ButtonColors(argb(0xFF222226.toInt()), argb(0xFFFFFFFF.toInt()))).build())
                            .build()
                        else LayoutElementBuilders.Spacer.Builder().setHeight(dp(1f)).build()
                    )
                    .build()
            )
            .setSecondaryLabelTextContent(
                Text.Builder(this, sub).setTypography(Typography.TYPOGRAPHY_CAPTION1).setColor(argb(0xFF8D929E.toInt())).build()
            )
            .build()
        val open = openClick()
        return LayoutElementBuilders.Box.Builder()
            .setWidth(expand()).setHeight(expand())
            .setModifiers(ModifiersBuilders.Modifiers.Builder().setClickable(open).build())
            .addContent(content)
            .build()
    }

    /** ▶/❚❚ do bloco: abre o app já pedindo para iniciar ou pausar */
    private fun toggleClick(what: String = "toggle"): ModifiersBuilders.Clickable = ModifiersBuilders.Clickable.Builder()
        .setId(what)
        .setOnClick(
            ActionBuilders.LaunchAction.Builder()
                .setAndroidActivity(
                    ActionBuilders.AndroidActivity.Builder()
                        .setPackageName(packageName)
                        .setClassName(MainActivity::class.java.name)
                        .addKeyToExtraMapping("tile", ActionBuilders.AndroidStringExtra.Builder().setValue(what).build())
                        .build()
                ).build()
        ).build()

    private fun openClick(): ModifiersBuilders.Clickable {
        return ModifiersBuilders.Clickable.Builder()
            .setId("open")
            .setOnClick(
                ActionBuilders.LaunchAction.Builder()
                    .setAndroidActivity(
                        ActionBuilders.AndroidActivity.Builder()
                            .setPackageName(packageName)
                            .setClassName(MainActivity::class.java.name)
                            .build()
                    ).build()
            ).build()
    }
}
