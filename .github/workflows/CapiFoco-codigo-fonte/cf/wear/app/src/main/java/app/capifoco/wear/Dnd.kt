package app.capifoco.wear

import android.app.NotificationManager
import android.content.Context
import android.content.Intent
import android.provider.Settings
import org.json.JSONObject

/**
 * Não perturbe automático: liga quando o foco está correndo e desliga quando ele para.
 * Só mexe se a pessoa ativou a opção e liberou o acesso; nunca desliga um Não perturbe que ela mesma ligou.
 */
object Dnd {
    private const val PREFS = "capifoco_dnd"

    private fun prefs(ctx: Context) = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE)

    fun enabled(ctx: Context): Boolean = prefs(ctx).getBoolean("on", false)
    fun setEnabled(ctx: Context, on: Boolean) { prefs(ctx).edit().putBoolean("on", on).apply() }

    fun granted(ctx: Context): Boolean =
        runCatching { ctx.getSystemService(NotificationManager::class.java).isNotificationPolicyAccessGranted }.getOrDefault(false)

    /** abre a tela do sistema para liberar o acesso; devolve false se o relógio não tiver essa tela */
    fun askAccess(ctx: Context): Boolean = runCatching {
        ctx.startActivity(Intent(Settings.ACTION_NOTIFICATION_POLICY_ACCESS_SETTINGS).addFlags(Intent.FLAG_ACTIVITY_NEW_TASK))
        true
    }.getOrDefault(false)

    fun apply(ctx: Context, t: JSONObject?) {
        runCatching {
            val nm = ctx.getSystemService(NotificationManager::class.java)
            if (!nm.isNotificationPolicyAccessGranted) return
            val p = prefs(ctx)
            val mine = p.getBoolean("set", false)
            val focusRunning = enabled(ctx) && t != null && t.optBoolean("running") && t.optString("mode", "focus") == "focus"
            if (focusRunning) {
                if (!mine && nm.currentInterruptionFilter == NotificationManager.INTERRUPTION_FILTER_ALL) {
                    nm.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_PRIORITY)
                    p.edit().putBoolean("set", true).apply()
                }
            } else if (mine) {
                nm.setInterruptionFilter(NotificationManager.INTERRUPTION_FILTER_ALL)
                p.edit().putBoolean("set", false).apply()
            }
        }
    }
}
