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

/** Atalho redondo: a bolinha roxa inteira com a capivara centralizada; tocar abre o app. */
class BlueShortcutComplicationService : SuspendingComplicationDataSourceService() {

    private fun data(type: ComplicationType): ComplicationData? {
        if (type != ComplicationType.SMALL_IMAGE) return null
        val img = SmallImage.Builder(Icon.createWithResource(this, R.drawable.ic_logo_blue), SmallImageType.PHOTO).build()
        return SmallImageComplicationData.Builder(img, PlainComplicationText.Builder("Abrir o CapiFoco").build())
            .setTapAction(Surfaces.openApp(this)).build()
    }

    override fun getPreviewData(type: ComplicationType): ComplicationData? = data(type)

    override suspend fun onComplicationRequest(request: ComplicationRequest): ComplicationData? = data(request.complicationType)
}
