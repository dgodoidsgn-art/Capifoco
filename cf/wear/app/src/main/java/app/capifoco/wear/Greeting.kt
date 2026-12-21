package app.capifoco.wear

import android.content.Context
import java.util.Calendar

/** Resumo da manhã: aparece uma vez por dia, na primeira vez que o app abre entre 5h e 13h. */
object Greeting {
    fun shouldShow(ctx: Context): Boolean {
        val c = Calendar.getInstance()
        val h = c.get(Calendar.HOUR_OF_DAY)
        if (h < 5 || h >= 13) return false
        val day = "${c.get(Calendar.YEAR)}-${c.get(Calendar.DAY_OF_YEAR)}"
        val p = ctx.getSharedPreferences("capifoco_greet", Context.MODE_PRIVATE)
        if (p.getString("day", null) == day) return false
        p.edit().putString("day", day).apply()
        return true
    }
}
