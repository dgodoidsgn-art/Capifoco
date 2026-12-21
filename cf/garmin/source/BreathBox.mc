import Toybox.Lang;
import Toybox.System;
import Toybox.Timer;
import Toybox.WatchUi;

// Box breathing 4-4-4-4: inspire 4 s, segure 4 s, solte 4 s, segure vazio 4 s — 4 rodadas.
// Mesma esfera do Wim Hof; cada fase vibra diferente (dá para fazer de olhos fechados).
class BreathBox {
    var phase = "idle";       // idle, in, hold, out, hold2, done
    var cycle = 0;
    var phaseAt = 0;
    hidden var step;
    hidden var aFrom = 0.55;
    hidden var aTo = 0.55;
    hidden var aAt = 0;
    hidden var aDur = 1;

    const SEC = 4;

    function initialize() {
        step = new Timer.Timer();
    }

    function cycles() { return 4; }

    function anim(to, dur) {
        aFrom = scale();
        aTo = to;
        aAt = System.getTimer();
        aDur = dur;
    }

    function animating() {
        return System.getTimer() - aAt < aDur + 100;
    }

    function scale() {
        var p = (System.getTimer() - aAt).toFloat() / aDur;
        if (p < 0) { p = 0.0; }
        if (p > 1) { p = 1.0; }
        var e = p < 0.5 ? 2 * p * p : 1 - (2 - 2 * p) * (2 - 2 * p) / 2;
        return aFrom + (aTo - aFrom) * e;
    }

    function active() {
        return phase.equals("in") || phase.equals("hold") || phase.equals("out") || phase.equals("hold2");
    }

    function shown() {
        return active() || phase.equals("done");
    }

    function holding() {
        return phase.equals("hold") || phase.equals("hold2");
    }

    // segundos que faltam na fase atual
    function left() {
        var l = SEC - (System.getTimer() - phaseAt) / 1000;
        return l < 1 ? 1 : l;
    }

    function label() {
        if (phase.equals("in")) { return "Inspire"; }
        if (phase.equals("hold")) { return "Segure"; }
        if (phase.equals("out")) { return "Solte"; }
        return "Segure vazio";
    }

    function start() {
        cycle = 1;
        aFrom = 0.55;
        aTo = 0.55;
        doIn();
    }

    hidden function go(p, next) {
        phase = p;
        phaseAt = System.getTimer();
        step.start(next, SEC * 1000, false);
        WatchUi.requestUpdate();
    }

    function doIn() as Void {
        anim(1.0, SEC * 1000);
        U.vibe([100, 300]);                               // inspire: um toque firme
        go("in", method(:doHold));
    }

    function doHold() as Void {
        U.vibe([90, 120, 0, 120, 90, 120]);               // segure cheio: dois toques curtos
        go("hold", method(:doOut));
    }

    function doOut() as Void {
        anim(0.55, SEC * 1000);
        U.vibe([100, 700]);                               // solte: uma vibração longa
        go("out", method(:doHold2));
    }

    function doHold2() as Void {
        U.vibe([90, 120, 0, 120, 90, 120]);               // segure vazio: dois toques curtos
        go("hold2", method(:next));
    }

    function next() as Void {
        if (cycle >= cycles()) {
            finish();
            return;
        }
        cycle += 1;
        doIn();
    }

    function finish() {
        step.stop();
        phase = "done";
        anim(0.7, 1500);
        U.vibe([100, 300, 0, 150, 100, 300, 0, 150, 100, 700]);
        WatchUi.requestUpdate();
    }

    // BACK: encerra (com pelo menos uma rodada feita mostra o resumo)
    function stop() {
        step.stop();
        if (cycle > 1) {
            cycle -= 1;
            phase = "done";
        } else {
            phase = "idle";
        }
        WatchUi.requestUpdate();
    }
}
