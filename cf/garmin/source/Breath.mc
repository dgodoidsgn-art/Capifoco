import Toybox.Lang;
import Toybox.Sensor;
import Toybox.System;
import Toybox.Timer;
import Toybox.WatchUi;

// Sessão de Wim Hof: 2 s inspirando + 2 s soltando, retenção até você apertar START,
// recuperação segurando o ar e a próxima rodada. Cada fase vibra diferente.
class Breath {
    var phase = "setup";      // setup, breath, hold, recover, pause, done
    var round = 0;
    var breathN = 0;
    var inhaling = false;
    var phaseAt = 0;          // System.getTimer() quando a fase atual começou
    var holds = [];
    var saved = null;         // null = salvando, true/false = resultado
    var hr = null;            // batimento atual
    hidden var hrAll = [];
    hidden var hrHoldMin = 0;
    hidden var hrHolds = [];
    hidden var step;
    // animação do círculo (igual ao Galaxy): tamanho de 0.45 a 1.0, com aceleração suave
    hidden var aFrom = 0.6;
    hidden var aTo = 0.6;
    hidden var aAt = 0;
    hidden var aDur = 1;

    function initialize() {
        step = new Timer.Timer();
    }

    function cfg(k, d) {
        if (M.st == null || M.st["s"] == null) { return d; }
        var v = M.st["s"][k];
        return v == null ? d : v;
    }

    // sessão fixa: 3 rodadas de 30 respirações, recuperação de 20 s (igual ao site e ao Galaxy)
    function rounds() { return 3; }
    function breaths() { return 30; }
    function rec() { return 20; }
    hidden var sid = 0;
    hidden var stepAt = 0;     // quando começou o passo atual (inspirar/soltar) para o espelho do PC

    // espelho ao vivo: manda o estado para o site/PC (tela grande). Sem PC aberto, o recado só se perde.
    function mirror(ph) {
        if (sid == 0) { return; }
        var now = System.getTimer();
        var el = 0;
        if (ph.equals("hold") || ph.equals("recover")) { el = now - phaseAt; }
        Live.send({"sid" => sid, "ph" => ph, "r" => round, "R" => rounds(), "n" => breathN, "N" => breaths(),
            "inh" => inhaling, "inMs" => 2000, "exMs" => 2000, "rec" => rec(), "hr" => hr == null ? 0 : hr,
            "holds" => holds, "el" => el, "bel" => now - stepAt, "sim" => 1});
    }

    // chamado pela tela a cada segundo: batimentos e sinal de vida a cada ~8 s
    function beat() {
        if (!active() || sid == 0) { return; }
        if (System.getTimer() - Live.lastSend > 8000) {
            mirror(phase.equals("pause") ? "recover" : phase);
        }
    }

    // anima o círculo até "to" em "dur" ms, partindo de onde está agora
    function anim(to, dur) {
        aFrom = scale();
        aTo = to;
        aAt = System.getTimer();
        aDur = dur;
    }

    function animating() {
        return System.getTimer() - aAt < aDur + 300;   // + o atraso da camada de fora
    }

    // tamanho atual (ease-in-out)
    function scale() {
        return scaleAt(0);
    }

    // tamanho de "lag" ms atrás: cada camada dos hexágonos segue a de dentro com um pequeno atraso
    function scaleAt(lag) {
        var p = (System.getTimer() - lag - aAt).toFloat() / aDur;
        if (p < 0) { p = 0.0; }
        if (p > 1) { p = 1.0; }
        var e = p < 0.5 ? 2 * p * p : 1 - (2 - 2 * p) * (2 - 2 * p) / 2;
        return aFrom + (aTo - aFrom) * e;
    }

    function active() {
        return phase.equals("breath") || phase.equals("hold") || phase.equals("recover") || phase.equals("pause");
    }

    function start() {
        sid = (System.getTimer() % 100000) + 1;
        round = 1;
        holds = [];
        hrAll = [];
        hrHolds = [];
        saved = null;
        aFrom = 0.6;
        aTo = 0.6;
        sensorsOn();
        beginRound();
    }

    function beginRound() as Void {
        phase = "breath";
        breathN = 0;
        nextBreath();
    }

    function nextBreath() as Void {
        breathN += 1;
        if (breathN > breaths()) {
            startHold();
            return;
        }
        inhaling = true;
        phaseAt = System.getTimer();
        stepAt = phaseAt;
        anim(1.0, 1900);
        if (breathN == breaths()) {
            U.vibe([100, 180, 0, 110, 100, 180, 0, 110, 100, 180]);   // última: três toques
        } else {
            U.vibe([100, 260]);                                       // inspire: um toque firme
        }
        step.start(method(:exhale), 2000, false);
        // o PC anima sozinho no mesmo ritmo; aqui só acerta a contagem de vez em quando
        if (breathN == 1 || breathN % 6 == 0) { mirror("breath"); }
        WatchUi.requestUpdate();
    }

    function exhale() as Void {
        inhaling = false;
        phaseAt = System.getTimer();
        stepAt = phaseAt;
        anim(0.62, 1900);
        U.vibe([90, 110, 0, 110, 90, 110]);                           // solte: dois toques curtos
        step.start(method(:nextBreath), 2000, false);
        WatchUi.requestUpdate();
    }

    function startHold() {
        phase = "hold";
        phaseAt = System.getTimer();
        hrHoldMin = 0;
        anim(0.56, 1200);
        U.vibe([100, 1000]);                                          // solte tudo e segure: vibração longa
        mirror("hold");
        WatchUi.requestUpdate();
    }

    // START durante a retenção: hora de respirar
    function recover() {
        if (!phase.equals("hold")) { return; }
        holds.add((System.getTimer() - phaseAt) / 1000);
        hrHolds.add(hrHoldMin);
        phase = "recover";
        inhaling = true;
        phaseAt = System.getTimer();
        anim(1.0, 1500);
        U.vibe([100, 600, 0, 250, 100, 600]);                         // inspire fundo e segure: duas longas
        step.start(method(:release), rec() * 1000, false);
        mirror("recover");
        WatchUi.requestUpdate();
    }

    function release() as Void {
        U.vibe([100, 250, 0, 150, 100, 250, 0, 150, 100, 250]);       // solte: três toques médios
        if (round >= rounds()) {
            finish();
            return;
        }
        round += 1;
        phase = "pause";
        anim(0.62, 1500);
        step.start(method(:beginRound), 2000, false);
        WatchUi.requestUpdate();
    }

    function finish() {
        step.stop();
        sensorsOff();
        phase = "done";
        U.vibe([100, 300, 0, 150, 100, 300, 0, 150, 100, 700]);
        Live.busy = false;
        mirror("done");
        sid = 0;
        save();
        WatchUi.requestUpdate();
    }

    // BACK durante a sessão: encerra e guarda as rodadas já feitas
    function stop() {
        step.stop();
        if (phase.equals("hold")) {
            holds.add((System.getTimer() - phaseAt) / 1000);
            hrHolds.add(hrHoldMin);
        }
        sensorsOff();
        Live.busy = false;
        if (holds.size() > 0) {
            phase = "done";
            mirror("done");
            save();
        } else {
            phase = "setup";
            mirror("stop");
        }
        sid = 0;
        WatchUi.requestUpdate();
    }

    // [média, mínima, máxima] dos batimentos da sessão (ou null)
    function hrSummary() {
        if (hrAll.size() == 0) { return null; }
        var sum = 0;
        var mn = 999;
        var mx = 0;
        for (var i = 0; i < hrAll.size(); i++) {
            var v = hrAll[i];
            sum += v;
            if (v < mn) { mn = v; }
            if (v > mx) { mx = v; }
        }
        return [(sum + hrAll.size() / 2) / hrAll.size(), mn, mx];
    }

    function save() {
        var rec = {"holds" => holds, "rounds" => holds.size(), "breaths" => breaths()};
        if (hrAll.size() > 0) {
            var sum = 0;
            var mn = 999;
            var mx = 0;
            for (var i = 0; i < hrAll.size(); i++) {
                var v = hrAll[i];
                sum += v;
                if (v < mn) { mn = v; }
                if (v > mx) { mx = v; }
            }
            rec["hr"] = {"avg" => (sum + hrAll.size() / 2) / hrAll.size(), "min" => mn, "max" => mx, "holds" => hrHolds};
        }
        saved = null;
        Net.saveBreath(rec);
    }

    // ---------- batimentos ----------
    (:typecheck(false))
    function sensorsOn() {
        try {
            Sensor.setEnabledSensors([Sensor.SENSOR_HEARTRATE]);
            Sensor.enableSensorEvents(method(:onSensor));
        } catch (e) { }
    }

    function sensorsOff() {
        try {
            Sensor.enableSensorEvents(null);
            Sensor.setEnabledSensors([]);
        } catch (e) { }
    }

    function onSensor(info) as Void {
        if (info == null || info.heartRate == null) { return; }
        hr = info.heartRate;
        if (active()) {
            hrAll.add(hr);
            if (phase.equals("hold") && (hrHoldMin == 0 || hr < hrHoldMin)) { hrHoldMin = hr; }
        }
    }
}
