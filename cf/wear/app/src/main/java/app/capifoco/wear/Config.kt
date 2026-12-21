package app.capifoco.wear

/**
 * COLE AQUI os mesmos dados que você usou no site do CapiFoco
 * (Supabase → Project Settings → API).
 * Use SOMENTE a chave pública (anon ou publishable), nunca a secreta.
 */
object Config {
    const val SUPABASE_URL = "https://xargqlgqzoisfbqychmt.supabase.co"
    const val SUPABASE_KEY = "sb_publishable_BTbPBF1vEaUQs9t6s1kw4w_gdwB_DXE"

    /**
     * Firebase (avisos push com o app fechado). Vêm do arquivo google-services.json.
     * Vazios = sem push; o resto do app funciona igual.
     */
    const val FIREBASE_APP_ID = "1:928923140657:android:eaf536afe17084f40a4b10"
    const val FIREBASE_API_KEY = "AIzaSyCWssfqhiZJmVLXGwGVT3YkrpfpTTmo5m0"
    const val FIREBASE_PROJECT_ID = "capifoco"
    const val FIREBASE_SENDER_ID = "928923140657"
}
