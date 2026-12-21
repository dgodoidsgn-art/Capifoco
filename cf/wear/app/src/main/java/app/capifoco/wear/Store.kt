package app.capifoco.wear

import android.content.Context

/** guarda a chave do relógio e o último timer conhecido (para o Tile e o alarme) */
object Store {
    private const val PREFS = "capifoco"

    fun token(ctx: Context): String? =
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("token", null)

    fun setToken(ctx: Context, token: String?) {
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().apply {
            if (token == null) remove("token") else putString("token", token)
        }.apply()
    }

    fun lastTimer(ctx: Context): String? =
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("timer", null)

    fun setLastTimer(ctx: Context, json: String) {
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("timer", json).apply()
    }

    fun lastTask(ctx: Context): String? =
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("taskTitle", null)

    fun setLastTask(ctx: Context, title: String?) {
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("taskTitle", title).apply()
    }

    /** nome secreto do canal de aviso instantâneo (vem do site, em root/live) */
    fun liveChannel(ctx: Context): String? =
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("liveCh", null)

    fun setLiveChannel(ctx: Context, ch: String?) {
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("liveCh", ch).apply()
    }

    /** toque leve quando falta 1 minuto (ligado por padrão) */
    fun warn1(ctx: Context): Boolean =
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getBoolean("warn1", true)

    fun setWarn1(ctx: Context, on: Boolean) {
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putBoolean("warn1", on).apply()
    }

    /** último endereço de push já enviado ao banco */
    fun fcmSent(ctx: Context): String? =
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("fcmSent", null)

    fun setFcmSent(ctx: Context, fcm: String?) {
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("fcmSent", fcm).apply()
    }

    /** focos completos de hoje (dia "aaaa-mm-dd|n"): o alarme usa para saber se foi o último do dia */
    fun dayFull(ctx: Context, day: String): Int {
        val v = ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).getString("dayFull", null) ?: return 0
        val i = v.indexOf('|'); if (i < 0 || v.substring(0, i) != day) return 0
        return v.substring(i + 1).toIntOrNull() ?: 0
    }

    fun setDayFull(ctx: Context, day: String, n: Int) {
        ctx.getSharedPreferences(PREFS, Context.MODE_PRIVATE).edit().putString("dayFull", "$day|$n").apply()
    }
}
