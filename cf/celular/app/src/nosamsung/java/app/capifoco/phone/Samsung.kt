package app.capifoco.phone

import android.app.Activity
import android.content.Context
import org.json.JSONObject

/** Sem o kit da Samsung em app/libs: o app funciona igual, só sem a nota do sono do Galaxy. */
object Samsung {
    const val SDK = false
    suspend fun hasPermission(ctx: Context): Boolean = false
    suspend fun request(activity: Activity): Boolean = false
    suspend fun read(ctx: Context, days: Int = 3): JSONObject = JSONObject()
}
