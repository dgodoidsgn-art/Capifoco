package app.capifoco.wear

import android.content.Context
import android.os.Build
import android.os.VibrationAttributes
import android.os.VibrationEffect
import android.os.Vibrator
import android.os.VibratorManager

/** Vibrações da respiração: cada fase tem um toque diferente, para fazer de olhos fechados. */
object Haptics {
    private fun vib(ctx: Context): Vibrator =
        if (Build.VERSION.SDK_INT >= 31) ctx.getSystemService(VibratorManager::class.java).defaultVibrator
        else @Suppress("DEPRECATION") (ctx.getSystemService(Context.VIBRATOR_SERVICE) as Vibrator)

    private fun amp(v: Vibrator, a: Int) = if (v.hasAmplitudeControl()) a else VibrationEffect.DEFAULT_AMPLITUDE

    /** vibra como alarme: intensidade de alarme e não é silenciado pelo Não perturbe */
    private fun play(v: Vibrator, e: VibrationEffect) {
        if (Build.VERSION.SDK_INT >= 33) v.vibrate(e, VibrationAttributes.createForUsage(VibrationAttributes.USAGE_ALARM))
        else @Suppress("DEPRECATION") v.vibrate(e)
    }

    private fun pulse(ctx: Context, ms: Long, strength: Int) {
        runCatching { val v = vib(ctx); play(v, VibrationEffect.createOneShot(ms, amp(v, strength))) }
    }

    /** timings alterna pausa, vibração, pausa, vibração… (começa com pausa) */
    private fun pattern(ctx: Context, timings: LongArray, strength: Int) {
        runCatching {
            val v = vib(ctx)
            val amps = IntArray(timings.size) { if (it % 2 == 1) amp(v, strength) else 0 }
            play(v, VibrationEffect.createWaveform(timings, amps, -1))
        }
    }

    /** inspire: uma vibração firme */
    fun inhale(ctx: Context) = pulse(ctx, 260, 255)
    /** solte: dois toques curtos */
    fun exhale(ctx: Context) = pattern(ctx, longArrayOf(0, 110, 110, 110), 230)
    /** última respiração da rodada: três toques firmes */
    fun lastBreath(ctx: Context) = pattern(ctx, longArrayOf(0, 180, 110, 180, 110, 180), 255)
    /** solte tudo e segure: vibração bem longa */
    fun holdStart(ctx: Context) = pulse(ctx, 1200, 255)
    /** a cada 30 s de retenção: um toque, só para marcar o tempo */
    fun tick(ctx: Context) = pulse(ctx, 150, 200)
    /** inspire fundo e segure (recuperação): duas vibrações longas */
    fun recover(ctx: Context) = pattern(ctx, longArrayOf(0, 600, 250, 600), 255)
    /** fim da recuperação, solte: três toques médios */
    fun release(ctx: Context) = pattern(ctx, longArrayOf(0, 250, 150, 250, 150, 250), 255)
    /** sessão concluída */
    fun done(ctx: Context) = pattern(ctx, longArrayOf(0, 300, 150, 300, 150, 700), 255)

    // ---------------- timer ----------------

    /** fim do foco, hora de descansar: três toques curtos e firmes ("tá-tá-tá") */
    fun focusEnd(ctx: Context) = pattern(ctx, longArrayOf(0, 220, 140, 220, 140, 220), 255)
    /** fim da pausa, hora de voltar: duas vibrações longas e fortes ("tuuum… tuuuum") */
    fun breakEnd(ctx: Context) = pattern(ctx, longArrayOf(0, 900, 350, 1300), 255)
    /** falta 1 minuto para a pausa acabar: dois toques leves (bem diferente do fim) */
    fun warn(ctx: Context) = pattern(ctx, longArrayOf(0, 90, 160, 90), 170)
    /** último foco do dia: uma longa e três curtinhas ("tuuum, tá-tá-tá") */
    fun dayEnd(ctx: Context) = pattern(ctx, longArrayOf(0, 1100, 300, 140, 120, 140, 120, 140), 255)
    /** tarefa concluída: dois toques rápidos */
    fun taskDone(ctx: Context) = pattern(ctx, longArrayOf(0, 70, 90, 70), 220)
    /** escolhe pelo modo que terminou (e avisa diferente se foi o último foco do dia) */
    fun end(ctx: Context, finishedMode: String) {
        if (finishedMode != "focus") { breakEnd(ctx); return }
        val key = Logic.dayKey(System.currentTimeMillis())
        val tot = Logic.total()
        if (Store.dayFull(ctx, key) + 1 >= tot) dayEnd(ctx) else focusEnd(ctx)
    }

    /** toque leve ao apertar um botão */
    fun click(ctx: Context) {
        runCatching {
            val v = vib(ctx)
            val e = if (Build.VERSION.SDK_INT >= 29) VibrationEffect.createPredefined(VibrationEffect.EFFECT_CLICK)
                else VibrationEffect.createOneShot(35, amp(v, 180))
            play(v, e)
        }
    }
}
