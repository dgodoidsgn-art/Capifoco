package app.capifoco.wear

import android.graphics.drawable.Icon
import androidx.wear.watchface.complications.data.ComplicationData
import androidx.wear.watchface.complications.data.ComplicationType
import androidx.wear.watchface.complications.data.PlainComplicationText
import androidx.wear.watchface.complications.data.SmallImage
import androidx.wear.watchface.complications.data.SmallImageComplicationData
import androidx.wear.watchface.complications.data.SmallImageType
import androidx.wear.watchface.complications.datasource.ComplicationRequest
import androidx.wear.watchface.complications.datasource.SuspendingComplicationDataSourceService

/** Atalho do Wim Hof: meias-luas de respiração no azul Nightwing; tocar abre o CapiFoco direto na respiração. */
class BreathShortcutComplicationService : SuspendingComplicationDataSourceService() {

    private fun data(type: ComplicationType): ComplicationData? {
        if (type != ComplicationType.SMALL_IMAGE) return null
        val img = SmallImage.Builder(Icon.createWithResource(this, R.drawable.ic_breath_blue), SmallImageType.PHOTO).build()
        return SmallImageComplicationData.Builder(img, PlainComplicationText.Builder("Respirar (Wim Hof)").build())
            .setTapAction(Surfaces.openApp(this, 1)).build()
    }

    override fun getPreviewData(type: ComplicationType): ComplicationData? = data(type)

    override suspend fun onComplicationRequest(request: ComplicationRequest): ComplicationData? = data(request.complicationType)
}
