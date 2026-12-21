package app.capifoco.wear

import android.graphics.drawable.Icon
import androidx.wear.watchface.complications.data.ComplicationData
import androidx.wear.watchface.complications.data.ComplicationText
import androidx.wear.watchface.complications.data.ComplicationType
import androidx.wear.watchface.complications.data.CountDownTimeReference
import androidx.wear.watchface.complications.data.CountUpTimeReference
import androidx.wear.watchface.complications.data.LongTextComplicationData
import androidx.wear.watchface.complications.data.MonochromaticImage
import androidx.wear.watchface.complications.data.PlainComplicationText
import androidx.wear.watchface.complications.data.ShortTextComplicationData
import androidx.wear.watchface.complications.data.TimeDifferenceComplicationText
import androidx.wear.watchface.complications.data.TimeDifferenceStyle
import androidx.wear.watchface.complications.datasource.ComplicationRequest
import androidx.wear.watchface.complications.datasource.SuspendingComplicationDataSourceService
import kotlinx.coroutines.withTimeoutOrNull
import java.time.Instant
import java.util.concurrent.TimeUnit

/** Nova fase no mostrador: "Dia N" (o dia em que começou é o Dia 1; vira à meia-noite). */
class PhaseComplicationService : SuspendingComplicationDataSourceService() {

    private fun plain(s: String) = PlainComplicationText.Builder(s).build()
    private fun mono() = MonochromaticImage.Builder(Icon.createWithResource(this, R.drawable.ic_logo)).build()

    private fun since(startMs: Long): ComplicationText =
        TimeDifferenceComplicationText.Builder(TimeDifferenceStyle.SHORT_DUAL_UNIT, CountUpTimeReference(Instant.ofEpochMilli(startMs)))
            .setMinimumTimeUnit(TimeUnit.HOURS).build()

    private fun until(startMs: Long): ComplicationText =
        TimeDifferenceComplicationText.Builder(TimeDifferenceStyle.SHORT_DUAL_UNIT, CountDownTimeReference(Instant.ofEpochMilli(startMs)))
            .setMinimumTimeUnit(TimeUnit.MINUTES).build()

    private fun dayOf(startMs: Long): Long {
        val z = java.time.ZoneId.systemDefault()
        val a = Instant.ofEpochMilli(startMs).atZone(z).toLocalDate()
        val b = Instant.ofEpochMilli(System.currentTimeMillis()).atZone(z).toLocalDate()
        return maxOf(1L, java.time.temporal.ChronoUnit.DAYS.between(a, b) + 1)
    }

    private fun data(type: ComplicationType, startMs: Long?, name: String): ComplicationData? {
        val open = Surfaces.openApp(this, 2)
        val pending = startMs != null && startMs > System.currentTimeMillis()
        val text = if (startMs == null) plain("--") else if (pending) until(startMs!!) else plain("Dia ${dayOf(startMs!!)}")
        val desc = plain(if (pending) "$name: tempo até começar" else "$name: dia ${startMs?.let { dayOf(it) } ?: 0}")
        return when (type) {
            ComplicationType.SHORT_TEXT ->
                ShortTextComplicationData.Builder(text, desc).setTitle(plain(if (pending) "Começa" else "Fase")).setMonochromaticImage(mono()).setTapAction(open).build()
            ComplicationType.LONG_TEXT ->
                LongTextComplicationData.Builder(text, desc).setTitle(plain(name)).setMonochromaticImage(mono()).setTapAction(open).build()
            else -> null
        }
    }

    override fun getPreviewData(type: ComplicationType): ComplicationData? =
        data(type, System.currentTimeMillis() - 12 * 86_400_000L - 5 * 3_600_000L, "Nova fase")

    override suspend fun onComplicationRequest(request: ComplicationRequest): ComplicationData? {
        Api.init(this)
        val token = Store.token(this)
        var start: Long? = null
        var name = "Nova fase"
        if (token != null) {
            withTimeoutOrNull(6_000) {
                runCatching {
                    Logic.getPhase(token)?.let { p ->
                        if (p.optLong("start", 0L) > 0L) start = p.optLong("start") - Api.skew
                        name = p.optString("name").takeIf { it.isNotBlank() } ?: name
                    }
                }
            }
        }
        // agendada para o futuro: um alarme troca a contagem regressiva pelo contador na hora certa;
        // já começada: o alarme vem na próxima meia-noite, para o "Dia N" virar sozinho
        runCatching {
            val st = start ?: 0L
            val nowMs = System.currentTimeMillis()
            val next = if (st > nowMs) st else if (st > 0L) {
                java.time.LocalDate.now().plusDays(1).atStartOfDay(java.time.ZoneId.systemDefault()).toInstant().toEpochMilli() + 5_000L
            } else 0L
            AlarmReceiver.schedulePhase(this, next)
        }
        return data(request.complicationType, start, name)
    }
}
