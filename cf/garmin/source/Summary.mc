import Toybox.Graphics;
import Toybox.Lang;
import Toybox.System;
import Toybox.WatchUi;

// Resumo do dia (menu do Timer): minutos de foco, pomodoros e o dia da fase
class SummaryView extends WatchUi.View {
    function initialize() {
        View.initialize();
    }

    function onUpdate(dc) {
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_BLACK);
        dc.clear();
        if (dc has :setAntiAlias) { dc.setAntiAlias(true); }
        var w = dc.getWidth();
        var h = dc.getHeight();
        var cx = w / 2;
        var fx = Graphics.FONT_XTINY;
        var st = M.st;
        U.text(dc, cx, h * 0.15, Graphics.FONT_TINY, U.FOCUS, "Resumo do dia");
        if (st == null) {
            U.text(dc, cx, h / 2, fx, U.GRAY, "carregando...");
            return;
        }
        var day = st["day"] != null ? st["day"] : {};
        var dm = day["min"] != null ? day["min"] : 0;
        var full = day["full"] != null ? day["full"] : 0;
        var t = M.timer();
        if (t != null && U.eq(t["m"], "focus") && t["dur"] != null) {
            dm += (t["dur"] - M.leftMs()) / 60000;
        }
        U.text(dc, cx, h * 0.36, Graphics.FONT_NUMBER_MEDIUM, Graphics.COLOR_WHITE, dm.toString());
        U.text(dc, cx, h * 0.50, fx, U.GRAY, "min de foco hoje");
        U.text(dc, cx, h * 0.64, Graphics.FONT_TINY, Graphics.COLOR_WHITE, full + (full == 1 ? " pomodoro" : " pomodoros"));
        var pd = M.phaseDay();
        if (pd != null) {
            U.text(dc, cx, h * 0.84, fx, U.FOCUS, U.fit(dc, fx, pd[2] + " · Dia " + pd[0], U.chord(w, h * 0.84, 30)));
        }
    }
}

class SummaryDelegate extends WatchUi.BehaviorDelegate {
    function initialize() {
        BehaviorDelegate.initialize();
    }
    function onBack() {
        WatchUi.popView(WatchUi.SLIDE_DOWN);
        return true;
    }
    function onSelect() {
        WatchUi.popView(WatchUi.SLIDE_DOWN);
        return true;
    }
}
