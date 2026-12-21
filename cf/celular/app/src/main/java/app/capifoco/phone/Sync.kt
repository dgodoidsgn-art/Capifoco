package app.capifoco.phone

import android.content.Context
import androidx.work.Constraints
import androidx.work.CoroutineWorker
import androidx.work.ExistingPeriodicWorkPolicy
import androidx.work.ExistingWorkPolicy
import androidx.work.NetworkType
import androidx.work.OneTimeWorkRequestBuilder
import androidx.work.PeriodicWorkRequestBuilder
import androidx.work.WorkManager
import androidx.work.WorkerParameters
import org.json.JSONObject
import java.text.SimpleDateFormat
import java.util.Date
import java.util.Locale
import java.util.concurrent.TimeUnit

/** Lê o Health Connect (e o Samsung Health, se tiver) e manda os últimos dias para a sua conta. */
object Sync {
    suspend fun run(ctx: Context, days: Int = 3): Result<String> = runCatching {
        val token = Store.token(ctx) ?: throw ApiException("Celular ainda não conectado à conta")
        if (!Health.available(ctx)) throw ApiException("Health Connect não está disponível")
        val hc = Health.read(ctx, days)
        val sam = runCatching { Samsung.read(ctx, days) }.getOrDefault(JSONObject())
        Api.putDays(token, "hc", hc)
        Api.putDays(token, "samsung", sam)
        val today = java.time.LocalDate.now().toString()
        Store.setToday(ctx, JSONObject()
            .put("hc", hc.optJSONObject(today) ?: JSONObject())
            .put("samsung", sam.optJSONObject(today) ?: JSONObject()).toString())
        val n = hc.length()
        val msg = "Enviado às " + SimpleDateFormat("HH:mm", Locale("pt", "BR")).format(Date()) + " · $n dia" + (if (n == 1) "" else "s")
        Store.setResult(ctx, true, msg)
        msg
    }.onFailure { Store.setResult(ctx, false, "Falhou: " + (it.message ?: it.javaClass.simpleName)) }

    /** de hora em hora, com internet, mesmo com o app fechado */
    fun schedule(ctx: Context) {
        val req = PeriodicWorkRequestBuilder<SyncWorker>(1, TimeUnit.HOURS)
            .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
            .build()
        WorkManager.getInstance(ctx).enqueueUniquePeriodicWork("saude", ExistingPeriodicWorkPolicy.UPDATE, req)
    }

    fun now(ctx: Context) {
        val req = OneTimeWorkRequestBuilder<SyncWorker>()
            .setConstraints(Constraints.Builder().setRequiredNetworkType(NetworkType.CONNECTED).build())
            .build()
        WorkManager.getInstance(ctx).enqueueUniqueWork("saude-agora", ExistingWorkPolicy.REPLACE, req)
    }
}

class SyncWorker(ctx: Context, params: WorkerParameters) : CoroutineWorker(ctx, params) {
    override suspend fun doWork(): Result {
        Sync.run(applicationContext)   // falhou? tenta de novo na próxima hora
        return Result.success()
    }
}
