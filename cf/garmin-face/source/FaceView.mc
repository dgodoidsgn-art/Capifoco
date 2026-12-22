import Toybox.Application;
import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Math;
import Toybox.System;
import Toybox.Time;
import Toybox.Time.Gregorian;
import Toybox.WatchUi;

// Mostrador do CapiFoco: hora grande, o pomodoro atual, a tarefa e o dia da fase.
// Anel = pomodoro. Atualiza uma vez por minuto.
class FaceView extends WatchUi.WatchFace {
    // as cores do app novo: verde no foco, azul nas pausas (cores puras da tela do Forerunner)
    const FOCUS = 0x00AA55;
    const SHORT = 0x55AAFF;
    const LONG = 0x55AAFF;
    const GRAY = 0xAAAAAA;
    const TRACK = 0x005500;
    const TRACK_B = 0x000055;
    const WD = ["dom", "seg", "ter", "qua", "qui", "sex", "sáb"];
    const MO = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

    function initialize() {
        WatchFace.initialize();
    }

    function onUpdate(dc) {
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_BLACK);
        dc.clear();
        if (dc has :setAntiAlias) { dc.setAntiAlias(true); }
        var w = dc.getWidth();
        var h = dc.getHeight();
        var cx = w / 2;
        var cy = h / 2;
        var fx = Graphics.FONT_XTINY;

        var d = null;
        var dw = 0;
        var tk = null;
        var bad = false;
        try {
            d = Application.Storage.getValue("d");
            dw = Application.Storage.getValue("dw");
            tk = Application.Storage.getValue("tk");
            bad = Application.Storage.getValue("bad") == true;
        } catch (e) { }
        if (dw == null) { dw = 0; }
        var now = Time.now().value();
        var gone = now - dw;
        if (gone < 0) { gone = 0; }

        // data e hora
        var g = Gregorian.info(Time.now(), Time.FORMAT_SHORT);
        var clk = System.getClockTime();
        var hr = clk.hour;
        if (!System.getDeviceSettings().is24Hour) { hr = hr % 12; if (hr == 0) { hr = 12; } }
        text(dc, cx, h * 0.20, fx, GRAY, WD[g.day_of_week - 1] + ", " + g.day + " " + MO[g.month - 1]);
        text(dc, cx, h * 0.40, Graphics.FONT_NUMBER_HOT, Graphics.COLOR_WHITE, hr.format("%02d") + ":" + clk.min.format("%02d"));

        var bat = System.getSystemStats().battery.toNumber();

        if (tk == null || d == null) {
            ring(dc, cx, cy, TRACK, FOCUS, 0.0);
            var msg = bad ? "código inválido" : "conectando...";
            text(dc, cx, h * 0.64, fx, bad ? 0xFF5555 : GRAY, fit(dc, fx, msg, chord(w, h * 0.64, 22)));
            text(dc, cx, h * 0.82, fx, GRAY, bat + "%");
            return;
        }

        // o que veio guardado é um dicionário (o compilador novo exige dizer isso)
        var dd = d as Dictionary;
        var t = dd["t"] as Dictionary;
        var m = t["m"];
        var run = t["r"] == true;
        var left = t["left"] == null ? 0 : t["left"];
        if (run) { left = left - gone * 1000; }
        if (left < 0) { left = 0; }
        var dur = t["dur"] == null || t["dur"] <= 0 ? 1 : t["dur"];
        var col = m != null && m.equals("short") ? SHORT : (m != null && m.equals("long") ? LONG : FOCUS);

        // anel de fora, igual ao do app: começa cheio e vai abrindo com o tempo, bolinha branca na ponta
        var frac = left.toFloat() / dur;
        ring(dc, cx, cy, col == FOCUS ? TRACK : TRACK_B, col, frac < 0 ? 0.0 : frac);

        // modo e minutos que faltam
        var label = m != null && m.equals("short") ? "Pausa" : (m != null && m.equals("long") ? "Pausa longa" : "Foco");
        var mins = (left + 59999) / 60000;
        var line;
        if (run && left <= 0) { line = label + " · acabou"; }
        else if (run && (m == null || !m.equals("focus"))) {
            // na pausa, o que importa é a hora de voltar
            var bk = Gregorian.info(Time.now().add(new Time.Duration(left / 1000)), Time.FORMAT_SHORT);
            line = "Pausa · volta " + bk.hour.format("%02d") + ":" + bk.min.format("%02d");
        }
        else if (run) { line = label + " · " + mins + " min"; }
        else { line = label + " · pausado"; }
        text(dc, cx, h * 0.605, Graphics.FONT_TINY, run ? col : GRAY, fit(dc, Graphics.FONT_TINY, line, chord(w, h * 0.605, 26)));

        var tt = t["tt"];
        if (tt != null && tt.length() > 0) {
            text(dc, cx, h * 0.70, fx, Graphics.COLOR_WHITE, fit(dc, fx, tt, chord(w, h * 0.70, 30)));
        }

        // embaixo: dia da fase, % da meta e bateria
        var foot = bat + "%";
        var ph = dd["ph"] as Dictionary?;
        if (ph != null && ph["el"] != null) {
            var el = ph["el"] + gone;
            if (el >= 0) {
                var startSec = now - el;
                var si = Gregorian.info(new Time.Moment(startSec), Time.FORMAT_SHORT);
                var startMid = startSec - (si.hour * 3600 + si.min * 60 + si.sec);
                var day = (Time.today().value() - startMid + 43200) / 86400 + 1;
                if (day < 1) { day = 1; }
                foot = "Dia " + day + " · " + foot;
            }
        }
        text(dc, cx, h * 0.82, fx, GRAY, fit(dc, fx, foot, chord(w, h * 0.82, 30)));
    }

    // anel grosso igual ao do app: trilho escuro, arco do topo no sentido do relógio e a bolinha branca na ponta
    hidden function ring(dc, cx, cy, track, col, frac) {
        var r = cx - 10;
        var pw = 8;
        dc.setPenWidth(pw);
        dc.setColor(track, Graphics.COLOR_TRANSPARENT);
        dc.drawCircle(cx, cy, r);
        if (frac > 0.005) {
            if (frac > 1) { frac = 1.0; }
            dc.setColor(col, Graphics.COLOR_TRANSPARENT);
            if (frac >= 0.997) {
                dc.drawCircle(cx, cy, r);
            } else {
                var endDeg = 90 - (frac * 360).toNumber();
                if (endDeg < 0) { endDeg += 360; }
                dc.drawArc(cx, cy, r, Graphics.ARC_CLOCKWISE, 90, endDeg);
                dc.fillCircle(cx, cy - r, pw / 2);
            }
            var a = Math.toRadians(90 - frac * 360);
            var kx = (cx + r * Math.cos(a)).toNumber();
            var ky = (cy - r * Math.sin(a)).toNumber();
            dc.setColor(Graphics.COLOR_BLACK, Graphics.COLOR_TRANSPARENT);
            dc.fillCircle(kx, ky, 8);
            dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
            dc.fillCircle(kx, ky, 6);
        }
        dc.setPenWidth(1);
    }

    hidden function text(dc, x, y, font, color, s) {
        dc.setColor(color, Graphics.COLOR_TRANSPARENT);
        dc.drawText(x, y, font, s, Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
    }

    hidden function chord(w, y, pad) {
        var r = w / 2.0;
        var dd = y - r;
        var c = r * r - dd * dd;
        if (c <= 0) { return 0; }
        return (2 * Math.sqrt(c) - 2 * pad).toNumber();
    }

    hidden function fit(dc, font, s, maxW) {
        if (s == null) { return ""; }
        if (maxW <= 0 || dc.getTextWidthInPixels(s, font) <= maxW) { return s; }
        var t = s;
        while (t.length() > 1 && dc.getTextWidthInPixels(t + "..", font) > maxW) {
            t = t.substring(0, t.length() - 1);
        }
        return t + "..";
    }
}
