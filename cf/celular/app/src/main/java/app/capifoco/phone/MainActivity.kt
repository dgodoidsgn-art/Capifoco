package app.capifoco.phone

import android.Manifest
import android.annotation.SuppressLint
import android.content.Context
import android.content.Intent
import android.content.pm.PackageManager
import android.graphics.Color
import android.net.Uri
import android.os.Build
import android.os.Bundle
import android.os.Handler
import android.os.Looper
import android.view.View
import android.view.ViewGroup
import android.view.WindowManager
import android.webkit.JavascriptInterface
import android.webkit.WebChromeClient
import android.webkit.WebResourceRequest
import android.webkit.WebResourceResponse
import android.webkit.WebSettings
import android.webkit.WebView
import android.webkit.WebViewClient
import android.widget.FrameLayout
import androidx.activity.ComponentActivity
import androidx.activity.OnBackPressedCallback
import androidx.core.view.ViewCompat
import androidx.core.view.WindowCompat
import androidx.core.view.WindowInsetsCompat
import androidx.lifecycle.lifecycleScope
import kotlinx.coroutines.Dispatchers
import kotlinx.coroutines.launch
import kotlinx.coroutines.withContext
import org.json.JSONObject
import java.io.File
import java.io.FileInputStream
import java.io.InputStream
import java.net.HttpURLConnection
import java.net.URL
import java.security.MessageDigest

/**
 * CapiFoco no celular: o mesmo app do PC e do iPad, aberto do próprio celular (na hora, até sem internet),
 * com o que o Android tem de melhor: notificação com o tempo e botões, bloco rápido, widget, atalhos,
 * Não perturbe no foco, 120 Hz e o app vivo com a tela desligada.
 */
class MainActivity : ComponentActivity() {
    private lateinit var web: WebView
    private val main = Handler(Looper.getMainLooper())

    @SuppressLint("SetJavaScriptEnabled")
    override fun onCreate(savedInstanceState: Bundle?) {
        super.onCreate(savedInstanceState)
        instance = this; alive = true
        Timer.channels(this)
        // tela inteira com barras claras (tema claro do app)
        WindowCompat.setDecorFitsSystemWindows(window, false)
        window.statusBarColor = Color.TRANSPARENT; window.navigationBarColor = Color.TRANSPARENT
        WindowCompat.getInsetsController(window, window.decorView).apply { isAppearanceLightStatusBars = true; isAppearanceLightNavigationBars = true }
        maxRefresh()

        val root = FrameLayout(this).apply { setBackgroundColor(0xFFEBF3F0.toInt()) }
        web = WebView(this).apply {
            layoutParams = FrameLayout.LayoutParams(ViewGroup.LayoutParams.MATCH_PARENT, ViewGroup.LayoutParams.MATCH_PARENT)
            setBackgroundColor(0xFFEBF3F0.toInt())
            overScrollMode = View.OVER_SCROLL_NEVER
        }
        root.addView(web); setContentView(root)
        ViewCompat.setOnApplyWindowInsetsListener(root) { v, ins ->
            val b = ins.getInsets(WindowInsetsCompat.Type.systemBars() or WindowInsetsCompat.Type.ime() or WindowInsetsCompat.Type.displayCutout())
            v.setPadding(b.left, b.top, b.right, b.bottom); WindowInsetsCompat.CONSUMED
        }

        web.settings.apply {
            javaScriptEnabled = true; domStorageEnabled = true; databaseEnabled = true
            mediaPlaybackRequiresUserGesture = false        // som de foco toca ao dar play
            cacheMode = WebSettings.LOAD_DEFAULT
            textZoom = 100
            setSupportZoom(false); builtInZoomControls = false
            userAgentString = userAgentString + " CapiFocoAndroid/2"
        }
        WebView.setWebContentsDebuggingEnabled(BuildConfig.DEBUG)
        web.addJavascriptInterface(JsBridge(), "CapiAndroid")
        web.webChromeClient = WebChromeClient()
        web.webViewClient = object : WebViewClient() {
            override fun shouldInterceptRequest(view: WebView, req: WebResourceRequest): WebResourceResponse? = Site.serve(this@MainActivity, req)
            override fun shouldOverrideUrlLoading(view: WebView, req: WebResourceRequest): Boolean {
                val u = req.url
                if (u.host == Site.HOST) return false
                runCatching { startActivity(Intent(Intent.ACTION_VIEW, u)) }   // links de fora no navegador
                return true
            }
            override fun onPageFinished(view: WebView, url: String) { pendingCmd?.let { c -> pendingCmd = null; main.postDelayed({ js(c) }, 1500) } }
        }
        // voltar: fecha folhas/telas do app; na tela do timer, manda o app para trás (sem fechar)
        onBackPressedDispatcher.addCallback(this, object : OnBackPressedCallback(true) {
            override fun handleOnBackPressed() {
                web.evaluateJavascript("(window.__capiBack&&window.__capiBack())||false") { r -> if (r != "true") moveTaskToBack(true) }
            }
        })
        handleIntent(intent)
        web.loadUrl(Site.URL)
        askNotifications()
        // versão nova publicada no Cloudflare: baixa em segundo plano e vale na próxima abertura
        lifecycleScope.launch { if (withContext(Dispatchers.IO) { Site.update(this@MainActivity) } && !TState.of(Prefs.state(this@MainActivity))?.running.orFalse()) web.reload() }
        Sync.schedule(this)
    }

    private fun Boolean?.orFalse() = this == true

    override fun onNewIntent(intent: Intent) { super.onNewIntent(intent); handleIntent(intent) }
    private fun handleIntent(i: Intent?) {
        val c = i?.getStringExtra("cmd") ?: i?.data?.getQueryParameter("cmd") ?: i?.data?.lastPathSegment?.takeIf { i.data?.scheme == "capifoco" }
        if (c != null) { if (this::web.isInitialized && web.url != null) js(c) else pendingCmd = c }
    }

    fun js(cmd: String) {
        val safe = cmd.filter { it.isLetterOrDigit() }
        main.post { if (this::web.isInitialized) web.evaluateJavascript("window.__capiCmd&&window.__capiCmd('$safe')", null) }
    }

    override fun onResume() { super.onResume(); visible = true; web.onResume(); web.resumeTimers() }
    // a página continua rodando em segundo plano (o timer e o som não podem parar)
    override fun onPause() { super.onPause(); visible = false }
    override fun onDestroy() {
        alive = false; if (instance === this) instance = null
        val s = TState.of(Prefs.state(this))
        if (s == null || !s.active) TimerService.stop(this)
        web.destroy(); super.onDestroy()
    }

    /** a tela do POCO F7 vai a 120 Hz: pede a maior taxa na mesma resolução */
    private fun maxRefresh() {
        runCatching {
            val d = if (Build.VERSION.SDK_INT >= 30) display else @Suppress("DEPRECATION") windowManager.defaultDisplay
            d ?: return
            val cur = d.mode
            val best = d.supportedModes.filter { it.physicalWidth == cur.physicalWidth && it.physicalHeight == cur.physicalHeight }.maxByOrNull { it.refreshRate } ?: return
            window.attributes = window.attributes.apply { preferredDisplayModeId = best.modeId }
        }
    }

    private fun askNotifications() {
        if (Build.VERSION.SDK_INT >= 33 && checkSelfPermission(Manifest.permission.POST_NOTIFICATIONS) != PackageManager.PERMISSION_GRANTED)
            requestPermissions(arrayOf(Manifest.permission.POST_NOTIFICATIONS), 1)
    }

    /** o que o app (JavaScript) pode pedir ao celular */
    inner class JsBridge {
        @JavascriptInterface fun isAndroid(): Boolean = true
        @JavascriptInterface fun update(json: String) { runCatching { Timer.update(this@MainActivity, JSONObject(json)) } }
        @JavascriptInterface fun keepScreen(on: Boolean) {
            main.post { if (on) window.addFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) else window.clearFlags(WindowManager.LayoutParams.FLAG_KEEP_SCREEN_ON) }
        }
        /** cópia de segurança semanal em Documentos/CapiFoco (sem pedir permissão: o Android deixa o app gravar lá) */
        @JavascriptInterface fun saveBackup(name: String, text: String): String {
            if (!Regex("^capifoco-backup-[\\d-]+\\.json$").matches(name)) return ""
            return runCatching {
                val cr = contentResolver
                val col = android.provider.MediaStore.Files.getContentUri("external")
                val rel = android.os.Environment.DIRECTORY_DOCUMENTS + "/CapiFoco"
                // mesma semana de novo: substitui o arquivo do mesmo nome
                cr.query(col, arrayOf(android.provider.MediaStore.MediaColumns._ID),
                    android.provider.MediaStore.MediaColumns.DISPLAY_NAME + "=? AND " + android.provider.MediaStore.MediaColumns.RELATIVE_PATH + " LIKE ?",
                    arrayOf(name, "$rel%"), null)?.use { c -> while (c.moveToNext()) cr.delete(android.content.ContentUris.withAppendedId(col, c.getLong(0)), null, null) }
                val v = android.content.ContentValues().apply {
                    put(android.provider.MediaStore.MediaColumns.DISPLAY_NAME, name)
                    put(android.provider.MediaStore.MediaColumns.MIME_TYPE, "application/json")
                    put(android.provider.MediaStore.MediaColumns.RELATIVE_PATH, rel)
                }
                val uri = cr.insert(col, v) ?: return ""
                cr.openOutputStream(uri)?.use { it.write(text.toByteArray()) } ?: return ""
                rel
            }.getOrDefault("")
        }
        @JavascriptInterface fun openHealth() { main.post { startActivity(Intent(this@MainActivity, HealthActivity::class.java)) } }
        @JavascriptInterface fun haptic(kind: String) {
            val v = getSystemService(android.os.Vibrator::class.java) ?: return
            val e = when (kind) {
                "tick" -> android.os.VibrationEffect.createPredefined(android.os.VibrationEffect.EFFECT_TICK)
                "done" -> android.os.VibrationEffect.createWaveform(longArrayOf(0, 40, 60, 80), -1)
                else -> android.os.VibrationEffect.createPredefined(android.os.VibrationEffect.EFFECT_CLICK)
            }
            runCatching { v.vibrate(e) }
        }
    }

    companion object {
        @Volatile var alive = false
        @Volatile var visible = false
        @Volatile var instance: MainActivity? = null
        var pendingCmd: String? = null
    }
}

/** leva os comandos (notificação, bloco rápido, widget) até o app */
object Bridge {
    fun send(ctx: Context, cmd: String) {
        val a = MainActivity.instance
        if (a != null && MainActivity.alive) a.js(cmd)
        else if (cmd != "tick") MainActivity.pendingCmd = cmd
    }
}

/** o app vem dentro do APK (assets/site) e a versão mais nova do Cloudflare fica em files/site */
object Site {
    const val URL = "https://capifoco.pages.dev/"
    const val HOST = "capifoco.pages.dev"
    private val NET_ONLY = setOf("/ping.txt", "/files.json", "/_headers")
    private val MIME = mapOf("html" to "text/html", "js" to "text/javascript", "css" to "text/css", "json" to "application/json", "svg" to "image/svg+xml",
        "png" to "image/png", "ico" to "image/x-icon", "woff2" to "font/woff2", "txt" to "text/plain", "webmanifest" to "application/manifest+json")

    private fun dir(ctx: Context) = File(ctx.filesDir, "site")
    @Volatile private var checked = false
    /** se o APK traz uma versão mais nova que a baixada, apaga a baixada (nunca volta para uma versão antiga) */
    private fun check(ctx: Context) {
        if (checked) return; checked = true
        val f = File(dir(ctx), "files.json"); if (!f.isFile) return
        val db = runCatching { JSONObject(f.readText()).optLong("b") }.getOrDefault(0L)
        val ab = runCatching { JSONObject(ctx.assets.open("site/files.json").bufferedReader().readText()).optLong("b") }.getOrDefault(0L)
        if (ab > db) dir(ctx).deleteRecursively()
    }
    private fun open(ctx: Context, p: String): InputStream? {
        check(ctx)
        val f = File(dir(ctx), p); if (f.isFile && f.canonicalPath.startsWith(dir(ctx).canonicalPath)) return FileInputStream(f)
        return runCatching { ctx.assets.open("site/$p") }.getOrNull()
    }

    fun serve(ctx: Context, req: WebResourceRequest): WebResourceResponse? {
        val u = req.url
        if (u.host != HOST || req.method != "GET") return null
        var p = u.path ?: "/"; if (NET_ONLY.contains(p)) return null
        if (p.endsWith("/")) p += "index.html"
        p = p.trimStart('/'); if (p.contains("..")) return null
        val ins = open(ctx, p) ?: return null
        val ext = p.substringAfterLast('.', "").lowercase()
        val mime = MIME[ext] ?: "application/octet-stream"
        return WebResourceResponse(mime, if (mime.startsWith("text") || ext == "json" || ext == "svg") "utf-8" else null, ins).apply {
            responseHeaders = mapOf("Cache-Control" to "no-cache", "Access-Control-Allow-Origin" to "*")
        }
    }

    private fun manifest(ctx: Context): JSONObject {
        check(ctx)
        val f = File(dir(ctx), "files.json")
        val txt = if (f.isFile) f.readText() else runCatching { ctx.assets.open("site/files.json").bufferedReader().readText() }.getOrNull()
        return txt?.let { runCatching { JSONObject(it) }.getOrNull() } ?: JSONObject().put("v", "").put("files", JSONObject())
    }
    private fun get(url: String): ByteArray? = runCatching {
        val c = (URL(url).openConnection() as HttpURLConnection).apply { connectTimeout = 8000; readTimeout = 15000; useCaches = false }
        try { if (c.responseCode == 200) c.inputStream.readBytes() else null } finally { c.disconnect() }
    }.getOrNull()
    private fun sha1(b: ByteArray) = MessageDigest.getInstance("SHA-1").digest(b).joinToString("") { "%02x".format(it) }

    /** baixa só o que mudou; troca tudo de uma vez quando terminar. Devolve true se atualizou. */
    fun update(ctx: Context): Boolean {
        val raw = get(URL + "files.json?t=" + System.currentTimeMillis()) ?: return false
        val man = runCatching { JSONObject(String(raw)) }.getOrNull() ?: return false
        val cur = manifest(ctx)
        if (man.optLong("b") <= cur.optLong("b")) return false  // só atualiza para uma versão MAIS NOVA
        val tmp = File(ctx.filesDir, "site.new"); tmp.deleteRecursively(); tmp.mkdirs()
        val files = man.getJSONObject("files"); val curFiles = cur.optJSONObject("files") ?: JSONObject()
        for (p in files.keys()) {
            val h = files.getString(p)
            val data = if (curFiles.optString(p) == h) open(ctx, p)?.use { it.readBytes() } else get(URL + p + "?v=" + h)
            if (data == null || sha1(data) != h) { tmp.deleteRecursively(); return false }
            File(tmp, p).apply { parentFile?.mkdirs(); writeBytes(data) }
        }
        File(tmp, "files.json").writeBytes(raw)
        dir(ctx).deleteRecursively(); tmp.renameTo(dir(ctx))
        return true
    }
}
