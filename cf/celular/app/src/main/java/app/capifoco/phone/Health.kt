package app.capifoco.phone

import android.content.Context
import androidx.health.connect.client.HealthConnectClient
import androidx.health.connect.client.permission.HealthPermission
import androidx.health.connect.client.records.ActiveCaloriesBurnedRecord
import androidx.health.connect.client.records.DistanceRecord
import androidx.health.connect.client.records.ExerciseSessionRecord
import androidx.health.connect.client.records.FloorsClimbedRecord
import androidx.health.connect.client.records.HeartRateRecord
import androidx.health.connect.client.records.HeartRateVariabilityRmssdRecord
import androidx.health.connect.client.records.OxygenSaturationRecord
import androidx.health.connect.client.records.Record
import androidx.health.connect.client.records.RespiratoryRateRecord
import androidx.health.connect.client.records.RestingHeartRateRecord
import androidx.health.connect.client.records.SleepSessionRecord
import androidx.health.connect.client.records.StepsRecord
import androidx.health.connect.client.records.TotalCaloriesBurnedRecord
import androidx.health.connect.client.records.Vo2MaxRecord
import androidx.health.connect.client.records.WeightRecord
import androidx.health.connect.client.request.ReadRecordsRequest
import androidx.health.connect.client.time.TimeRangeFilter
import org.json.JSONArray
import org.json.JSONObject
import java.time.Duration
import java.time.Instant
import java.time.LocalDate
import java.time.ZoneId
import kotlin.math.roundToInt
import kotlin.math.roundToLong
import kotlin.reflect.KClass

/**
 * Lê o Health Connect do celular. Ali chegam:
 *  - Samsung Health (Galaxy Watch e passos do celular, se o Samsung Health estiver instalado)
 *  - Garmin Connect (Forerunner)
 *  - o contador de passos do próprio celular (Mi Fitness / Google Fit, se gravarem)
 * Cada registro diz de qual app veio, então separamos por fonte: galaxy, garmin ou celular.
 * Os passos vão em blocos de 10 minutos para o site não contar a mesma caminhada duas vezes.
 */
object Health {
    val READ: Set<String> = setOf(
        HealthPermission.getReadPermission(StepsRecord::class),
        HealthPermission.getReadPermission(SleepSessionRecord::class),
        HealthPermission.getReadPermission(HeartRateRecord::class),
        HealthPermission.getReadPermission(RestingHeartRateRecord::class),
        HealthPermission.getReadPermission(HeartRateVariabilityRmssdRecord::class),
        HealthPermission.getReadPermission(ExerciseSessionRecord::class),
        HealthPermission.getReadPermission(DistanceRecord::class),
        HealthPermission.getReadPermission(ActiveCaloriesBurnedRecord::class),
        HealthPermission.getReadPermission(TotalCaloriesBurnedRecord::class),
        HealthPermission.getReadPermission(FloorsClimbedRecord::class),
        HealthPermission.getReadPermission(OxygenSaturationRecord::class),
        HealthPermission.getReadPermission(RespiratoryRateRecord::class),
        HealthPermission.getReadPermission(WeightRecord::class),
        HealthPermission.getReadPermission(Vo2MaxRecord::class),
    )
    val BACKGROUND: String = HealthPermission.PERMISSION_READ_HEALTH_DATA_IN_BACKGROUND

    fun available(ctx: Context) = HealthConnectClient.getSdkStatus(ctx) == HealthConnectClient.SDK_AVAILABLE
    private fun client(ctx: Context) = HealthConnectClient.getOrCreate(ctx)
    suspend fun granted(ctx: Context): Set<String> =
        if (!available(ctx)) emptySet() else client(ctx).permissionController.getGrantedPermissions()

    private suspend fun <T : Record> all(c: HealthConnectClient, cls: KClass<T>, range: TimeRangeFilter, ok: Set<String>): List<T> {
        if (HealthPermission.getReadPermission(cls) !in ok) return emptyList()
        val out = ArrayList<T>()
        var token: String? = null
        do {
            val r = c.readRecords(ReadRecordsRequest(cls, range, pageToken = token))
            out += r.records
            token = r.pageToken
        } while (token != null)
        return out
    }

    /** de qual relógio veio o registro */
    fun srcOf(r: Record): String {
        val pkg = r.metadata.dataOrigin.packageName
        return when {
            pkg.contains("garmin", ignoreCase = true) -> "garmin"
            pkg == "com.sec.android.app.shealth" -> "galaxy"
            else -> "celular"
        }
    }

    private class Acc {
        val bins = DoubleArray(144)
        var dist = 0.0
        var kAct = 0.0
        var kTot = 0.0
        var floors = 0.0
        val hr = ArrayList<Long>()
        val hrHour = Array(24) { ArrayList<Long>() }
        var hrRest: Long? = null
        val hrv = ArrayList<Double>()
        val spo2 = ArrayList<Double>()
        val resp = ArrayList<Double>()
        var weight: Double? = null
        var vo2: Double? = null
        var sleep: JSONObject? = null
        var sleepMin = 0
        val ex = JSONArray()
    }

    /**
     * Lê os últimos [days] dias e devolve um JSON por dia: { "o": { "galaxy": {...}, "garmin": {...} } }
     */
    suspend fun read(ctx: Context, days: Int = 3): JSONObject {
        val c = client(ctx)
        val ok = granted(ctx)
        val zone = ZoneId.systemDefault()
        val today = LocalDate.now(zone)
        val first = today.minusDays((days - 1).toLong())
        // começa 12 h antes para pegar o sono que terminou na manhã do primeiro dia
        val range = TimeRangeFilter.between(first.atStartOfDay(zone).toInstant().minus(Duration.ofHours(12)), Instant.now())
        val map = HashMap<String, HashMap<String, Acc>>()
        fun dayOf(t: Instant) = t.atZone(zone).toLocalDate()
        fun acc(d: LocalDate, src: String): Acc? =
            if (d.isBefore(first) || d.isAfter(today)) null else map.getOrPut(d.toString()) { HashMap() }.getOrPut(src) { Acc() }

        // passos, repartidos em blocos de 10 minutos
        for (r in all(c, StepsRecord::class, range, ok)) {
            val src = srcOf(r)
            val total = Duration.between(r.startTime, r.endTime).seconds.coerceAtLeast(1)
            var t = r.startTime
            if (!r.endTime.isAfter(r.startTime)) {
                val z = t.atZone(zone)
                acc(z.toLocalDate(), src)?.let { it.bins[(z.hour * 60 + z.minute) / 10] += r.count.toDouble() }
                continue
            }
            while (t.isBefore(r.endTime)) {
                val z = t.atZone(zone)
                val binStart = z.withMinute(z.minute / 10 * 10).withSecond(0).withNano(0)
                var next = binStart.plusMinutes(10).toInstant()
                if (next.isAfter(r.endTime)) next = r.endTime
                val frac = Duration.between(t, next).seconds.toDouble() / total
                acc(z.toLocalDate(), src)?.let { it.bins[(z.hour * 60 + z.minute) / 10] += r.count * frac }
                t = next
            }
        }
        for (r in all(c, DistanceRecord::class, range, ok)) acc(dayOf(r.startTime), srcOf(r))?.let { it.dist += r.distance.inMeters }
        for (r in all(c, ActiveCaloriesBurnedRecord::class, range, ok)) acc(dayOf(r.startTime), srcOf(r))?.let { it.kAct += r.energy.inKilocalories }
        for (r in all(c, TotalCaloriesBurnedRecord::class, range, ok)) acc(dayOf(r.startTime), srcOf(r))?.let { it.kTot += r.energy.inKilocalories }
        for (r in all(c, FloorsClimbedRecord::class, range, ok)) acc(dayOf(r.startTime), srcOf(r))?.let { it.floors += r.floors }
        for (r in all(c, HeartRateRecord::class, range, ok)) {
            val src = srcOf(r)
            for (s in r.samples) {
                val z = s.time.atZone(zone)
                acc(z.toLocalDate(), src)?.let { it.hr += s.beatsPerMinute; it.hrHour[z.hour] += s.beatsPerMinute }
            }
        }
        for (r in all(c, RestingHeartRateRecord::class, range, ok)) acc(dayOf(r.time), srcOf(r))?.let { it.hrRest = r.beatsPerMinute }
        for (r in all(c, HeartRateVariabilityRmssdRecord::class, range, ok)) acc(dayOf(r.time), srcOf(r))?.let { it.hrv += r.heartRateVariabilityMillis }
        for (r in all(c, OxygenSaturationRecord::class, range, ok)) acc(dayOf(r.time), srcOf(r))?.let { it.spo2 += r.percentage.value }
        for (r in all(c, RespiratoryRateRecord::class, range, ok)) acc(dayOf(r.time), srcOf(r))?.let { it.resp += r.rate }
        for (r in all(c, WeightRecord::class, range, ok)) acc(dayOf(r.time), srcOf(r))?.let { it.weight = r.weight.inKilograms }
        for (r in all(c, Vo2MaxRecord::class, range, ok)) acc(dayOf(r.time), srcOf(r))?.let { it.vo2 = r.vo2MillilitersPerMinuteKilogram }

        // sono: conta no dia em que você acordou; fica a noite mais longa de cada fonte
        for (r in all(c, SleepSessionRecord::class, range, ok)) {
            val a = acc(dayOf(r.endTime), srcOf(r)) ?: continue
            val min = Duration.between(r.startTime, r.endTime).toMinutes().toInt()
            if (min <= a.sleepMin) continue
            a.sleepMin = min
            val st = JSONObject()
            val segs = JSONArray()
            var deep = 0L; var light = 0L; var rem = 0L; var awake = 0L
            for (s in r.stages) {
                val m = Duration.between(s.startTime, s.endTime).toMinutes()
                val code = when (s.stage) {
                    SleepSessionRecord.STAGE_TYPE_DEEP -> { deep += m; "d" }
                    SleepSessionRecord.STAGE_TYPE_REM -> { rem += m; "r" }
                    SleepSessionRecord.STAGE_TYPE_LIGHT, SleepSessionRecord.STAGE_TYPE_SLEEPING -> { light += m; "l" }
                    SleepSessionRecord.STAGE_TYPE_AWAKE, SleepSessionRecord.STAGE_TYPE_AWAKE_IN_BED, SleepSessionRecord.STAGE_TYPE_OUT_OF_BED -> { awake += m; "a" }
                    else -> { light += m; "l" }
                }
                segs.put(JSONArray().put(Duration.between(r.startTime, s.startTime).toMinutes()).put(Duration.between(r.startTime, s.endTime).toMinutes()).put(code))
            }
            if (r.stages.isNotEmpty()) st.put("deep", deep).put("light", light).put("rem", rem).put("awake", awake)
            a.sleep = JSONObject()
                .put("start", r.startTime.toEpochMilli()).put("end", r.endTime.toEpochMilli())
                .put("min", if (r.stages.isNotEmpty()) (deep + light + rem).toInt() else min)
                .put("bed", min)
                .put("st", st).put("segs", segs)
        }

        // treinos (corrida, caminhada, musculação…), com a distância e as calorias do mesmo período
        val distRecs = all(c, DistanceRecord::class, range, ok)
        val kcalRecs = all(c, ActiveCaloriesBurnedRecord::class, range, ok)
        for (r in all(c, ExerciseSessionRecord::class, range, ok)) {
            val src = srcOf(r)
            val a = acc(dayOf(r.startTime), src) ?: continue
            val inside = { s: Instant, e: Instant -> !s.isBefore(r.startTime) && !e.isAfter(r.endTime) }
            val d = distRecs.filter { srcOf(it) == src && inside(it.startTime, it.endTime) }.sumOf { it.distance.inMeters }
            val k = kcalRecs.filter { srcOf(it) == src && inside(it.startTime, it.endTime) }.sumOf { it.energy.inKilocalories }
            val j = JSONObject()
                .put("t", exerciseName(r.exerciseType))
                .put("s", r.startTime.toEpochMilli()).put("e", r.endTime.toEpochMilli())
                .put("min", Duration.between(r.startTime, r.endTime).toMinutes())
            r.title?.takeIf { it.isNotBlank() }?.let { j.put("n", it) }
            if (d > 0) j.put("m", d.roundToInt())
            if (k > 0) j.put("kcal", k.roundToInt())
            a.ex.put(j)
        }

        val out = JSONObject()
        for ((day, srcs) in map) {
            val o = JSONObject()
            for ((src, a) in srcs) {
                val j = JSONObject()
                val bins = JSONObject()
                var steps = 0L
                a.bins.forEachIndexed { i, v -> val n = v.roundToLong(); if (n > 0) { bins.put(i.toString(), n); steps += n } }
                if (steps > 0) j.put("steps", steps).put("bins", bins)
                if (a.dist > 0) j.put("m", a.dist.roundToInt())
                if (a.kAct > 0) j.put("kcal", a.kAct.roundToInt())
                if (a.kTot > 0) j.put("kcalTot", a.kTot.roundToInt())
                if (a.floors > 0) j.put("floors", a.floors.roundToInt())
                if (a.hr.isNotEmpty()) {
                    val hh = JSONArray()
                    a.hrHour.forEach { l -> hh.put(if (l.isEmpty()) JSONObject.NULL else l.average().roundToInt()) }
                    j.put("hr", JSONObject().put("min", a.hr.min()).put("max", a.hr.max()).put("avg", a.hr.average().roundToInt()).put("h", hh))
                }
                a.hrRest?.let { j.put("rest", it) }
                if (a.hrv.isNotEmpty()) j.put("hrv", a.hrv.average().roundToInt())
                if (a.spo2.isNotEmpty()) j.put("spo2", (a.spo2.average() * 10).roundToInt() / 10.0)
                if (a.resp.isNotEmpty()) j.put("resp", (a.resp.average() * 10).roundToInt() / 10.0)
                a.weight?.let { j.put("kg", (it * 10).roundToInt() / 10.0) }
                a.vo2?.let { j.put("vo2", (it * 10).roundToInt() / 10.0) }
                a.sleep?.let { j.put("sleep", it) }
                if (a.ex.length() > 0) j.put("ex", a.ex)
                if (j.length() > 0) o.put(src, j)
            }
            if (o.length() > 0) out.put(day, JSONObject().put("o", o))
        }
        return out
    }

    fun exerciseName(t: Int): String = when (t) {
        ExerciseSessionRecord.EXERCISE_TYPE_RUNNING, ExerciseSessionRecord.EXERCISE_TYPE_RUNNING_TREADMILL -> "corrida"
        ExerciseSessionRecord.EXERCISE_TYPE_WALKING -> "caminhada"
        ExerciseSessionRecord.EXERCISE_TYPE_HIKING -> "trilha"
        ExerciseSessionRecord.EXERCISE_TYPE_BIKING, ExerciseSessionRecord.EXERCISE_TYPE_BIKING_STATIONARY -> "bike"
        ExerciseSessionRecord.EXERCISE_TYPE_STRENGTH_TRAINING, ExerciseSessionRecord.EXERCISE_TYPE_WEIGHTLIFTING -> "musculação"
        ExerciseSessionRecord.EXERCISE_TYPE_SWIMMING_POOL, ExerciseSessionRecord.EXERCISE_TYPE_SWIMMING_OPEN_WATER -> "natação"
        ExerciseSessionRecord.EXERCISE_TYPE_YOGA -> "yoga"
        ExerciseSessionRecord.EXERCISE_TYPE_HIGH_INTENSITY_INTERVAL_TRAINING -> "HIIT"
        ExerciseSessionRecord.EXERCISE_TYPE_STRETCHING -> "alongamento"
        ExerciseSessionRecord.EXERCISE_TYPE_ELLIPTICAL -> "elíptico"
        ExerciseSessionRecord.EXERCISE_TYPE_STAIR_CLIMBING, ExerciseSessionRecord.EXERCISE_TYPE_STAIR_CLIMBING_MACHINE -> "escada"
        ExerciseSessionRecord.EXERCISE_TYPE_ROWING_MACHINE -> "remo"
        ExerciseSessionRecord.EXERCISE_TYPE_CALISTHENICS -> "calistenia"
        ExerciseSessionRecord.EXERCISE_TYPE_MARTIAL_ARTS, ExerciseSessionRecord.EXERCISE_TYPE_BOXING -> "luta"
        ExerciseSessionRecord.EXERCISE_TYPE_SOCCER -> "futebol"
        else -> "treino"
    }
}
