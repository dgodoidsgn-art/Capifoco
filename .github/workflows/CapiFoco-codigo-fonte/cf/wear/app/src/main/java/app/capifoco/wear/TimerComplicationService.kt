package app.capifoco.wear

import androidx.wear.watchface.complications.data.ComplicationData
import androidx.wear.watchface.complications.data.ComplicationText
import androidx.wear.watchface.complications.data.ComplicationType
import androidx.wear.watchface.complications.data.CountDownTimeReference
import androidx.wear.watchface.complications.data.LongTextComplicationData
import androidx.wear.watchface.complications.data.PlainComplicationText
import androidx.wear.watchface.complications.data.RangedValueComplicationData
import androidx.wear.watchface.complications.data.ShortTextComplicationData
import androidx.wear.watchface.complications.data.TimeDifferenceComplicationText
import androidx.wear.watchface.complications.data.TimeDifferenceStyle
import androidx.wear.watchface.complications.datasource.ComplicationRequest
import androidx.wear.watchface.complications.datasource.SuspendingComplicationDataSourceService
import kotlinx.coroutines.withTimeoutOrNull
import org.json.JSONObject
import java.time.Instant
import java.util.concurrent.TimeUnit

/**
 * Timer no mostrador: minutos que faltam (o próprio mostrador vai contando).
 * - texto curto: "23m" com "Foco" em cima
 * - redonda: anel que enche conforme o tempo passa, com os minutos no meio
 * - comprida: "23 min" com "Foco · nome da tarefa"
 */
class TimerComplicationService : SuspendingComplicationDataSourceService() {

    private fun plain(s: String) = PlainComplicationText.Builder(s).build()

    private fun countdown(endMs: Long): ComplicationText =
        TimeDifferenceComplicationText.Builder(TimeDifferenceStyle.SHORT_SINGLE_UNIT, CountDownTimeReference(Instant.ofEpochMilli(endMs)))
            .setMinimumTimeUnit(TimeUnit.MINUTES).build()

    /** text: minutos; title: "Foco"/"Pausa"/"Pausado"; task: nome da tarefa; progress: 0..1 do tempo já passado */
    private fun data(type: ComplicationType, text: ComplicationText, title: String, task: String?, progress: Float): ComplicationData? {
        val open = Surfaces.openApp(this)
        val desc = plain("CapiFoco: $title")
        return when (type) {
            ComplicationType.SHORT_TEXT ->
                ShortTextComplicationData.Builder(text, desc).setTitle(plain(title)).setTapAction(open).build()
            ComplicationType.RANGED_VALUE ->
                RangedValueComplicationData.Builder((progress * 100f).coerceIn(0f, 100f), 0f, 100f, desc)
                    .setText(text).setTitle(plain(title)).setTapAction(open).build()
            ComplicationType.LONG_TEXT ->
                LongTextComplicationData.Builder(text, desc)
                    .setTitle(plain(if (task.isNullOrBlank()) title else "$title · $task")).setTapAction(open).build()
            else -> null
        }
    }

    override fun getPreviewData(type: ComplicationType): ComplicationData? =
        data(type, plain("23m"), "Foco", "Logo Amplus", 0.55f)

    override suspend fun onComplicationRequest(request: ComplicationRequest): ComplicationData? {
        val type = request.complicationType
        Api.init(this)
        val token = Store.token(this) ?: return data(type, plain("--"), "Capi", null, 0f)
        var t: JSONObject? = Store.lastTimer(this)?.let { runCatching { JSONObject(it) }.getOrNull() }
        // com o push ligado o relógio já recebe cada mudança: lê só o que está guardado (economiza bateria)
        if (!Api.hasPending() && !Push.enabled()) {
            withTimeoutOrNull(5_000) { runCatching { Api.get(token, Logic.C_ROOT, "timer")["timer"] }.getOrNull() }?.let {
                t = it; Store.setLastTimer(this, it.toString())
            }
        }
        val tm = t ?: return data(type, plain("--"), "Capi", null, 0f)
        val mode = tm.optString("mode", "focus")
        val dur = tm.optLong("duration").takeIf { it > 0 } ?: 1L
        val task = Store.lastTask(this)
        return if (tm.optBoolean("running")) {
            val end = tm.optLong("endsAt") - Api.skew
            val left = (end - System.currentTimeMillis()).coerceIn(0L, dur)
            data(type, countdown(end), if (mode == "focus") "Foco" else "Pausa", if (mode == "focus") task else null, 1f - left.toFloat() / dur)
        } else {
            val rem = tm.optLong("remaining").coerceIn(0L, dur)
            val mins = Math.ceil(rem / 60000.0).toInt()
            data(type, plain("${mins}m"), "Pausado", if (mode == "focus") task else null, 1f - rem.toFloat() / dur)
        }
    }
}
