package app.capifoco.phone

import android.app.Activity
import android.content.Context
import com.samsung.android.sdk.health.data.HealthDataService
import com.samsung.android.sdk.health.data.HealthDataStore
import com.samsung.android.sdk.health.data.permission.AccessType
import com.samsung.android.sdk.health.data.permission.Permission
import com.samsung.android.sdk.health.data.request.DataType
import com.samsung.android.sdk.health.data.request.DataTypes
import com.samsung.android.sdk.health.data.request.LocalTimeFilter
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.time.LocalDate
import java.time.LocalDateTime
import java.time.ZoneId

/**
 * Samsung Health (kit oficial da Samsung, modo desenvolvedor ligado no Samsung Health).
 * Traz o que o Health Connect não tem: a NOTA DO SONO do Galaxy Watch.
 */
object Samsung {
    const val SDK = true
    private val PERMS: Set<Permission> = setOf(Permission.of(DataTypes.SLEEP, AccessType.READ))

    private fun store(ctx: Context): HealthDataStore = HealthDataService.getStore(ctx.applicationContext)

    suspend fun hasPermission(ctx: Context): Boolean = runCatching {
        store(ctx).getGrantedPermissions(PERMS).containsAll(PERMS)
    }.getOrDefault(false)

    suspend fun request(activity: Activity): Boolean = runCatching {
        store(activity).requestPermissions(PERMS, activity).containsAll(PERMS)
    }.getOrDefault(false)

    /** dia (em que você acordou) → { sleep: { score, min, start, end } } */
    suspend fun read(ctx: Context, days: Int = 3): JSONObject = withContext(Dispatchers.IO) {
        val out = JSONObject()
        if (!hasPermission(ctx)) return@withContext out
        val zone = ZoneId.systemDefault()
        val today = LocalDate.now(zone)
        val start = today.minusDays(days.toLong()).atTime(12, 0)
        val end = LocalDateTime.now(zone)
        val req = DataTypes.SLEEP.readDataRequestBuilder
            .setLocalTimeFilter(LocalTimeFilter.of(start, end))
            .build()
        val list = store(ctx).readData(req).dataList
        for (p in list) {
            val endAt = p.endTime ?: continue
            val day = endAt.atZone(zone).toLocalDate().toString()
            val score = p.getValue(DataType.SleepType.SLEEP_SCORE)
            val dur = p.getValue(DataType.SleepType.DURATION)
            val min = dur?.toMinutes()?.toInt() ?: 0
            val prev = out.optJSONObject(day)?.optJSONObject("sleep")
            if (prev != null && prev.optInt("min") >= min) continue
            val s = JSONObject().put("min", min).put("start", p.startTime.toEpochMilli()).put("end", endAt.toEpochMilli())
            if (score != null) s.put("score", score)
            out.put(day, JSONObject().put("sleep", s))
        }
        out
    }
}
