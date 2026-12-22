package app.capifoco.wear

import android.Manifest
import android.content.Context
import android.content.pm.PackageManager
import androidx.health.services.client.HealthServices
import androidx.health.services.client.MeasureCallback
import androidx.health.services.client.data.Availability
import androidx.health.services.client.data.DataPointContainer
import androidx.health.services.client.data.DataType
import androidx.health.services.client.data.DataTypeAvailability
import androidx.health.services.client.data.DeltaDataType

/** Batimentos em tempo real pelo sensor do relógio (Health Services). */
class HeartRate(
    ctx: Context,
    private val onStatus: (String?) -> Unit,
    private val onBpm: (Int) -> Unit
) {
    private val client = HealthServices.getClient(ctx.applicationContext).measureClient
    private var on = false

    private val callback = object : MeasureCallback {
        override fun onAvailabilityChanged(dataType: DeltaDataType<*, *>, availability: Availability) {
            if (availability is DataTypeAvailability) {
                onStatus(
                    when (availability) {
                        DataTypeAvailability.AVAILABLE -> null
                        DataTypeAvailability.ACQUIRING -> "medindo…"
                        DataTypeAvailability.UNAVAILABLE_DEVICE_OFF_BODY -> "ajuste o relógio no pulso"
                        DataTypeAvailability.UNAVAILABLE -> "sensor indisponível"
                        else -> "medindo…"
                    }
                )
            }
        }

        override fun onDataReceived(data: DataPointContainer) {
            val bpm = data.getData(DataType.HEART_RATE_BPM).lastOrNull()?.value ?: return
            if (bpm in 25.0..230.0) { onStatus(null); onBpm(Math.round(bpm).toInt()) }
        }
    }

    fun start() {
        if (on) return
        onStatus("medindo…")
        val r = runCatching { client.registerMeasureCallback(DataType.HEART_RATE_BPM, callback) }
        on = r.isSuccess
        if (r.isFailure) onStatus("sensor indisponível")
    }

    fun stop() {
        if (!on) return
        on = false
        runCatching { client.unregisterMeasureCallbackAsync(DataType.HEART_RATE_BPM, callback) }
    }

    companion object {
        /** Wear OS 6 (Android 16) usa a permissão nova de saúde; os anteriores usam BODY_SENSORS */
        const val READ_HEART_RATE = "android.permission.health.READ_HEART_RATE"
        val PERMISSIONS = arrayOf(Manifest.permission.BODY_SENSORS, READ_HEART_RATE)

        fun allowed(ctx: Context) = PERMISSIONS.any { ctx.checkSelfPermission(it) == PackageManager.PERMISSION_GRANTED }
    }
}
