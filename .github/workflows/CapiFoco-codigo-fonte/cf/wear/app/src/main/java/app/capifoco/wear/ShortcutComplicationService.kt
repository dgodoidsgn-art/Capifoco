package app.capifoco.wear

import android.graphics.drawable.Icon
import androidx.wear.watchface.complications.data.ComplicationData
import androidx.wear.watchface.complications.data.ComplicationType
import androidx.wear.watchface.complications.data.MonochromaticImage
import androidx.wear.watchface.complications.data.MonochromaticImageComplicationData
import androidx.wear.watchface.complications.data.PlainComplicationText
import androidx.wear.watchface.complications.data.ShortTextComplicationData
import androidx.wear.watchface.complications.data.SmallImage
import androidx.wear.watchface.complications.data.SmallImageComplicationData
import androidx.wear.watchface.complications.data.SmallImageType
import androidx.wear.watchface.complications.datasource.ComplicationRequest
import androidx.wear.watchface.complications.datasource.SuspendingComplicationDataSourceService

/** Atalho redondo para o mostrador: a capivara em branco; tocar abre o CapiFoco. */
class ShortcutComplicationService : SuspendingComplicationDataSourceService() {

    private fun plain(s: String) = PlainComplicationText.Builder(s).build()
    private fun icon() = Icon.createWithResource(this, R.drawable.ic_logo)

    private fun data(type: ComplicationType): ComplicationData? {
        val desc = plain("Abrir o CapiFoco")
        val open = Surfaces.openApp(this)
        return when (type) {
            ComplicationType.MONOCHROMATIC_IMAGE ->
                MonochromaticImageComplicationData.Builder(MonochromaticImage.Builder(icon()).build(), desc)
                    .setTapAction(open).build()
            ComplicationType.SMALL_IMAGE ->
                SmallImageComplicationData.Builder(SmallImage.Builder(icon(), SmallImageType.ICON).build(), desc)
                    .setTapAction(open).build()
            ComplicationType.SHORT_TEXT ->
                ShortTextComplicationData.Builder(plain("Capi"), desc)
                    .setMonochromaticImage(MonochromaticImage.Builder(icon()).build())
                    .setTapAction(open).build()
            else -> null
        }
    }

    override fun getPreviewData(type: ComplicationType): ComplicationData? = data(type)

    override suspend fun onComplicationRequest(request: ComplicationRequest): ComplicationData? = data(request.complicationType)
}
