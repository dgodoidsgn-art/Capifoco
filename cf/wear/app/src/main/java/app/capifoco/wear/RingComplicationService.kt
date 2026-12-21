package app.capifoco.wear

import android.graphics.drawable.Icon
import androidx.wear.watchface.complications.data.ComplicationData
import androidx.wear.watchface.complications.data.ComplicationType
import androidx.wear.watchface.complications.data.MonochromaticImage
import androidx.wear.watchface.complications.data.PlainComplicationText
import androidx.wear.watchface.complications.data.RangedValueComplicationData
import androidx.wear.watchface.complications.datasource.ComplicationRequest
import androidx.wear.watchface.complications.datasource.SuspendingComplicationDataSourceService
import org.json.JSONObject

/**
 * Atalho com anel: a capivara no meio e um anel em volta que vai se completando
 * durante o foco ou a pausa. Parado, o anel mostra onde você parou. Tocar abre o app.
 * Não usa internet: lê o timer que o relógio já guardou (leve para a bateria).
 */
class RingComplicationService : SuspendingComplicationDataSourceService() {

    private fun data(progress: Float, label: String): ComplicationData =
        RangedValueComplicationData.Builder((progress * 100f).coerceIn(0f, 100f), 0f, 100f,
            PlainComplicationText.Builder("CapiFoco: $label").build())
            .setMonochromaticImage(MonochromaticImage.Builder(Icon.createWithResource(this, R.drawable.ic_logo)).build())
            .setTapAction(Surfaces.openApp(this))
            .build()

    override fun getPreviewData(type: ComplicationType): ComplicationData? =
        if (type == ComplicationType.RANGED_VALUE) data(0.6f, "Foco") else null

    override suspend fun onComplicationRequest(request: ComplicationRequest): ComplicationData? {
        if (request.complicationType != ComplicationType.RANGED_VALUE) return null
        Api.init(this)
        val t = Store.lastTimer(this)?.let { runCatching { JSONObject(it) }.getOrNull() } ?: return data(0f, "abrir")
        val dur = t.optLong("duration").takeIf { it > 0 } ?: return data(0f, "abrir")
        val left = Logic.remaining(t).coerceIn(0L, dur)
        return data(1f - left.toFloat() / dur, Surfaces.label(t.optString("mode", "focus")))
    }
}
