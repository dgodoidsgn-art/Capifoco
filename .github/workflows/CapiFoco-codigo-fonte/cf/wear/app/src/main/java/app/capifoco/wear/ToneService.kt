package app.capifoco.wear

import android.app.Notification
import android.app.NotificationChannel
import android.app.NotificationManager
import android.app.PendingIntent
import android.app.Service
import android.content.Context
import android.content.Intent
import android.content.pm.ServiceInfo
import android.media.AudioAttributes
import android.media.AudioFormat
import android.media.AudioTrack
import android.os.Build
import android.os.IBinder
import androidx.compose.runtime.mutableStateOf
import androidx.core.app.NotificationCompat

/**
 * Solfeggio 528 Hz puro, ligado à mão (não começa sozinho com o foco).
 * O tom é gerado no relógio: 1 segundo com 528 ciclos inteiros, repetido sem emenda. Sem arquivo, sem internet.
 * Toca no fone Bluetooth conectado ao relógio (ou no alto-falante) e continua com a tela apagada.
 */
class ToneService : Service() {
    companion object {
        const val FREQ = 528
        private const val CH = "cf_tone"
        private const val ID = 31
        private const val STOP = "app.capifoco.wear.TONE_STOP"
        val playing = mutableStateOf(false)

        fun toggle(ctx: Context) { if (playing.value) stop(ctx) else start(ctx) }
        fun start(ctx: Context) {
            playing.value = true
            ctx.startForegroundService(Intent(ctx, ToneService::class.java))
        }
        fun stop(ctx: Context) { ctx.stopService(Intent(ctx, ToneService::class.java)); playing.value = false }
    }

    private var track: AudioTrack? = null

    override fun onBind(intent: Intent?): IBinder? = null

    override fun onStartCommand(intent: Intent?, flags: Int, startId: Int): Int {
        if (intent?.action == STOP) { stopSelf(); return START_NOT_STICKY }
        val n = buildNotification()
        if (Build.VERSION.SDK_INT >= 29) startForeground(ID, n, ServiceInfo.FOREGROUND_SERVICE_TYPE_MEDIA_PLAYBACK)
        else startForeground(ID, n)
        if (track == null) play()
        playing.value = true
        return START_NOT_STICKY
    }

    private fun play() {
        val sr = 44100
        val n = sr // 1 s = 528 ciclos completos: o loop não estala
        val pcm = ShortArray(n)
        val amp = 0.25 * Short.MAX_VALUE
        val k = 2.0 * Math.PI * FREQ / sr
        for (i in 0 until n) pcm[i] = (Math.sin(k * i) * amp).toInt().toShort()
        val t = AudioTrack.Builder()
            .setAudioAttributes(AudioAttributes.Builder().setUsage(AudioAttributes.USAGE_MEDIA).setContentType(AudioAttributes.CONTENT_TYPE_MUSIC).build())
            .setAudioFormat(AudioFormat.Builder().setEncoding(AudioFormat.ENCODING_PCM_16BIT).setSampleRate(sr).setChannelMask(AudioFormat.CHANNEL_OUT_MONO).build())
            .setTransferMode(AudioTrack.MODE_STATIC)
            .setBufferSizeInBytes(n * 2)
            .build()
        t.write(pcm, 0, n)
        t.setLoopPoints(0, n, -1)
        t.setVolume(0f)   // entra suave, sem clique
        t.play()
        track = t
        Thread { for (s in 1..20) { Thread.sleep(40); runCatching { t.setVolume(s / 20f) } } }.start()
    }

    private fun buildNotification(): Notification {
        val nm = getSystemService(NotificationManager::class.java)
        if (nm.getNotificationChannel(CH) == null)
            nm.createNotificationChannel(NotificationChannel(CH, "Som 528 Hz", NotificationManager.IMPORTANCE_LOW))
        val stopPi = PendingIntent.getService(this, 2, Intent(this, ToneService::class.java).setAction(STOP), PendingIntent.FLAG_IMMUTABLE)
        val openPi = PendingIntent.getActivity(this, 3, Intent(this, MainActivity::class.java), PendingIntent.FLAG_IMMUTABLE)
        return NotificationCompat.Builder(this, CH)
            .setSmallIcon(R.drawable.ic_stat).setColor(0xFF24926C.toInt())
            .setContentTitle("528 Hz tocando")
            .setContentText("Toque em Parar para desligar")
            .setOngoing(true).setSilent(true)
            .setContentIntent(openPi)
            .addAction(0, "Parar", stopPi)
            .setCategory(NotificationCompat.CATEGORY_SERVICE)
            .build()
    }

    override fun onDestroy() {
        runCatching { track?.stop() }
        runCatching { track?.release() }
        track = null
        playing.value = false
        super.onDestroy()
    }
}
