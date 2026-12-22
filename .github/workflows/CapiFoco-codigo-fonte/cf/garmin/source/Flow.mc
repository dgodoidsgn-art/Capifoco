import Toybox.Application;
import Toybox.Lang;
import Toybox.Time;

// Flow: cronômetro livre no relógio (conta para cima). A cada 50 min completos grava um foco cheio
// no mesmo histórico do site; ao encerrar, o que passou do último bloco entra como foco parcial.
module FL {
    const BLOCK = 3000;          // 50 min em segundos
    var on = false;              // modo Flow escolhido (no lugar do Pomodoro)
    var run = false;
    var t0 = 0;                  // quando começou o trecho rodando agora (segundos, hora do relógio)
    var acc = 0;                 // segundos dos trechos anteriores
    var logged = 0;              // blocos de 50 min já gravados
    var sid = "";

    function load() {
        var d = Application.Storage.getValue("fl");
        if (d instanceof Lang.Dictionary) {
            on = d["on"] == true;
            run = d["run"] == true;
            t0 = d["t0"] != null ? d["t0"] : 0;
            acc = d["acc"] != null ? d["acc"] : 0;
            logged = d["lg"] != null ? d["lg"] : 0;
            sid = d["sid"] != null ? d["sid"] : "";
        }
    }

    function save() {
        Application.Storage.setValue("fl", {"on" => on, "run" => run, "t0" => t0, "acc" => acc, "lg" => logged, "sid" => sid});
    }

    function nowS() {
        return Time.now().value();
    }

    function elapsed() {
        var e = acc;
        if (run) {
            var d = nowS() - t0;
            if (d > 0) { e += d; }
        }
        return e;
    }

    function toggle() {
        if (run) {
            acc = elapsed();
            run = false;
        } else {
            if (sid.length() == 0) { sid = nowS().toString(); }
            t0 = nowS();
            run = true;
        }
        save();
    }

    function setMode(f) {
        if (f == on) { return; }
        if (!f && elapsed() > 0) { stop(); }
        on = f;
        save();
    }

    function taskId() {
        var t = M.timer();
        if (t == null) { return ""; }
        var id = t["task"];
        return (id instanceof Lang.String) ? id : "";
    }

    // "min|sid|atMs|full|taskId" (o banco grava com a hora certa, mesmo se chegar depois)
    function send(min, full, tag) {
        var at = nowS().toLong() * 1000;
        Net.act("flow", min.toString() + "|" + sid + tag + "|" + at.toString() + "|" + (full ? "1" : "0") + "|" + taskId());
    }

    // chamado a cada segundo com o Flow rodando (e ao encerrar)
    function check() {
        var blocks = elapsed() / BLOCK;
        while (logged < blocks) {
            logged += 1;
            save();
            send(50, true, "b" + logged);
            U.vibe(U.VIBE_TAP);
        }
    }

    function stop() {
        check();
        var rest = elapsed() - logged * BLOCK;
        if (rest >= 60 && sid.length() > 0) { send(rest / 60, false, "r"); }
        run = false;
        acc = 0;
        t0 = 0;
        logged = 0;
        sid = "";
        save();
    }
}
