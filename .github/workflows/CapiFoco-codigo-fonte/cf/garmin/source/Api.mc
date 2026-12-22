import Toybox.Application;
import Toybox.Background;
import Toybox.Communications;
import Toybox.Lang;
import Toybox.System;
import Toybox.Time;
import Toybox.Time.Gregorian;
import Toybox.WatchUi;

// Estado do app: o que veio do banco e quando chegou
module M {
    var st = null;        // último estado (dicionário vindo de garmin_state / garmin_act)
    var at = 0;           // System.getTimer() quando o estado chegou
    var err = null;       // texto curto de erro de conexão
    var api = null;       // fila de pedidos
    var breath = null;    // sessão de Wim Hof
    var vibedEnd = "";    // fim de timer que já vibrou (para não vibrar duas vezes)
    var warnedEnd = "";   // pausa que já recebeu o aviso de 1 minuto
    var completing = false;
    var unpair = false;   // pedido de desconectar (troca de tela no próximo segundo)
    var box = null;       // sessão de box breathing 4-4-4-4
    var cached = false;   // true enquanto o que aparece é o estado guardado (antes do banco responder)
    var nagAt = 0;        // quando o fim vibrou (para repetir em +1 e +2 min até apertar um botão)
    var nagN = 0;

    function tz() {
        return System.getClockTime().timeZoneOffset;
    }

    function timer() {
        if (st == null) { return null; }
        return st["t"];
    }

    // ms que faltam agora (descontando o tempo desde que o estado chegou)
    function leftMs() {
        var t = timer();
        if (t == null) { return 0; }
        var l = t["left"];
        if (l == null) { l = 0; }
        if (t["r"] == true) {
            l = l - (System.getTimer() - at);
        }
        return l;
    }

    // sem conexão agora (há ações esperando na fila)
    function offline() {
        return err != null && Net.outbox().size() > 0;
    }

    (:typecheck(false))
    // a etapa acabou: avança sozinho (como o banco faria), para funcionar mesmo sem o celular.
    // foco → a pausa certa já correndo; pausa → foco parado esperando o START.
    function advance() {
        var t = timer();
        if (t == null || t["e"] == null) { return; }
        var oldE = t["e"].toLong();
        var nx = t["nx"];
        var day = st["day"];
        if (U.eq(t["m"], "focus")) {
            if (t["dur"] != null) { Application.Storage.setValue("fd", t["dur"]); }
            if (day != null && day["full"] != null) { day["full"] = day["full"] + 1; }
            var nm = (nx != null && nx["m"] != null) ? nx["m"] : "short";
            var mins = (nx != null && nx["min"] != null) ? nx["min"] : 20;
            if (U.eq(nm, "focus")) {
                // último foco do dia: fica parado
                t["m"] = "focus"; t["r"] = false; t["left"] = focusDur(); t["dur"] = focusDur(); t["e"] = "0";
            } else {
                var d = mins * 60000;
                t["m"] = nm; t["r"] = true; t["dur"] = d;
                t["e"] = (oldE + d).toString();
                // o tempo de pausa conta a partir do fim do foco
                t["left"] = ((oldE + d) - Time.now().value().toLong() * 1000).toNumber();
                at = System.getTimer();
            }
            t["nx"] = {"m" => "focus", "min" => focusDur() / 60000};
        } else {
            t["m"] = "focus"; t["r"] = false; t["left"] = focusDur(); t["dur"] = focusDur(); t["e"] = "0";
            t["nx"] = null;
            at = System.getTimer();
        }
        saveGlance();
    }

    function focusDur() {
        var fd = Application.Storage.getValue("fd");
        return (fd instanceof Lang.Number && fd > 0) ? fd : 3000000;
    }

    function setState(d) {
        st = d;
        at = System.getTimer();
        err = null;
        cached = false;
        saveGlance();
    }

    // guarda o último estado ao fechar o app, para abrir na hora da próxima vez
    function saveCache() {
        if (st == null || cached) { return; }
        try {
            var el = (System.getTimer() - at) / 1000;
            Application.Storage.setValue("st", st);
            Application.Storage.setValue("sw", Time.now().value() - el);
        } catch (e) { }
    }

    // abre com o estado guardado, descontando o tempo que passou com o app fechado
    function loadCache() {
        if (st != null) { return; }
        try {
            var d = Application.Storage.getValue("st");
            var sw = Application.Storage.getValue("sw");
            if (!(d instanceof Lang.Dictionary) || sw == null) { return; }
            var gone = Time.now().value() - sw;
            if (gone < 0 || gone > 43200) { return; }   // mais de 12 h: espera o banco
            st = d;
            at = System.getTimer() - gone * 1000;
            cached = true;
            var t = timer();
            // se acabou enquanto estava fechado, o segundo plano já avisou: não vibra de novo
            if (t != null && t["r"] == true && leftMs() <= 0 && t["e"] != null) { vibedEnd = t["e"]; }
        } catch (e) { }
    }

    // dia da fase pelo calendário: [dia, início em segundos, nome] ou null
    function phaseDay() {
        if (st == null || st["ph"] == null) { return null; }
        var ph = st["ph"];
        var el = ph["el"] + (System.getTimer() - at) / 1000;
        if (el < 0) { return null; }
        var startSec = Time.now().value() - el;
        var si = Gregorian.info(new Time.Moment(startSec), Time.FORMAT_SHORT);
        var startMid = startSec - (si.hour * 3600 + si.min * 60 + si.sec);
        var day = (Time.today().value() - startMid + 43200) / 86400 + 1;
        if (day < 1) { day = 1; }
        return [day, startSec, ph["name"] != null ? ph["name"] : "Nova fase"];
    }

    // resumo para o glance: [modo, rodando, fim em segundos epoch ou segundos restantes, tarefa]
    function saveGlance() {
        var t = timer();
        if (t == null) { return; }
        var left = leftMs() / 1000;
        var v = t["r"] == true ? Time.now().value() + left : left;
        Application.Storage.setValue("g", [t["m"], t["r"] == true, v, t["tt"]]);
    }
}

// Fila de pedidos ao Supabase (um de cada vez; o Garmin usa o Bluetooth do celular)
class Api {
    hidden var queue = [];
    hidden var busy = false;
    hidden var cb = null;

    function initialize() {
    }

    function rpc(fn, params, callback) {
        queue.add([Cfg.URL + "/rest/v1/rpc/" + fn, params, callback]);
        if (!busy) { next(); }
    }

    // avisa o Galaxy Watch (push) que o timer mudou; a resposta é ignorada
    function notifyWatch() {
        var tk = Store.token();
        if (tk == null) { return; }
        queue.add([Cfg.URL + "/functions/v1/notify-watch", {"device" => tk}, null]);
        if (!busy) { next(); }
    }

    function pending() {
        return busy || queue.size() > 0;
    }

    (:typecheck(false))
    hidden function next() {
        if (queue.size() == 0) { busy = false; return; }
        var item = queue[0];
        queue = queue.slice(1, queue.size());
        busy = true;
        cb = item[2];
        var opts = {
            :method => Communications.HTTP_REQUEST_METHOD_POST,
            :headers => {
                "Content-Type" => Communications.REQUEST_CONTENT_TYPE_JSON,
                "apikey" => Cfg.KEY
            },
            :responseType => Communications.HTTP_RESPONSE_CONTENT_TYPE_JSON
        };
        Communications.makeWebRequest(item[0], item[1], opts, method(:onResp));
    }

    function onResp(code, data) as Void {
        var c = cb;
        cb = null;
        busy = false;
        if (c != null) {
            c.invoke(code, data);
        }
        next();
    }
}

// Funções de alto nível usadas pelas telas
module Net {
    function api() {
        if (M.api == null) { M.api = new Api(); }
        return M.api;
    }

    // trata a resposta padrão (estado completo); devolve true se deu certo
    function handle(code, data) {
        if (code == 200 && data instanceof Lang.Dictionary && data["ok"] == true) {
            M.setState(data);
            var t = M.timer();
            if (t != null) { Bg.schedule(t["r"] == true, M.leftMs() / 1000); }
            WatchUi.requestUpdate();
            return true;
        }
        if (data instanceof Lang.Dictionary && data["message"] != null
            && data["message"].toString().find("aparelho_desconectado") != null) {
            // o relógio foi removido no site: volta para a tela de código
            Store.clear();
            M.st = null;
            var p = new PairView();
            WatchUi.switchToView(p, new PairDelegate(p), WatchUi.SLIDE_IMMEDIATE);
            return false;
        }
        M.err = code < 0 ? "Sem conexão com o celular" : "Erro " + code;
        var n = outbox().size();
        if (code < 0 && n > 0) { M.err = "Sem conexão · " + n + " na fila"; }
        WatchUi.requestUpdate();
        return false;
    }

    function refresh() {
        var tk = Store.token();
        if (tk == null) { return; }
        // se há ações feitas sem conexão, manda elas primeiro (a última resposta já traz o estado)
        if (outbox().size() > 0) { flush(); return; }
        api().rpc("garmin_state", {"p_token" => tk, "p_tz" => M.tz()}, new Lang.Method(Net, :onState));
    }

    function onState(code, data) {
        handle(code, data);
    }

    // ---------- fila de ações (funciona sem conexão) ----------
    // cada item: [ação, argumento]. Fica guardada no relógio até o banco confirmar.
    var sending = false;

    function outbox() {
        var q = Application.Storage.getValue("q");
        return q instanceof Lang.Array ? q : [];
    }

    // start, pause, skip, reset, task, done, complete
    function act(a, arg) {
        if (Store.token() == null) { return; }
        if (arg == null) { arg = ""; }
        // iniciar/pausar levam a hora em que você apertou, para valer mesmo se chegar depois
        if (a.equals("start") || a.equals("pause")) {
            arg = (Time.now().value().toLong() * 1000).toString();
        }
        var q = outbox();
        var last = q.size() > 0 ? q[q.size() - 1] : null;
        if (last == null || !U.eq(last[0], a) || !U.eq(last[1], arg)) {
            if (q.size() >= 20) { q = q.slice(1, q.size()); }
            q.add([a, arg]);
            Application.Storage.setValue("q", q);
        }
        flush();
    }

    function flush() {
        if (sending) { return; }
        var tk = Store.token();
        var q = outbox();
        if (tk == null || q.size() == 0) { return; }
        sending = true;
        api().rpc("garmin_act", {"p_token" => tk, "p_tz" => M.tz(), "p_act" => q[0][0], "p_arg" => q[0][1]},
            new Lang.Method(Net, :onAct));
    }

    function onAct(code, data) {
        sending = false;
        M.completing = false;
        if (code < 0) {
            // sem conexão: a ação continua na fila e vai na próxima conferência
            handle(code, data);
            return;
        }
        // deu certo ou o banco recusou: tira da fila para não travar as próximas
        var q = outbox();
        if (q.size() > 0) { Application.Storage.setValue("q", q.slice(1, q.size())); }
        var ok = handle(code, data);
        if (outbox().size() > 0) {
            flush();
        } else if (ok) {
            api().notifyWatch();
        }
    }

    // remove a conexão no banco (resposta ignorada)
    function unpair() {
        var tk = Store.token();
        if (tk == null) { return; }
        try { Background.deleteTemporalEvent(); } catch (e) { }
        api().rpc("watch_unpair", {"p_token" => tk}, null);
    }

    function saveBreath(rec) {
        var tk = Store.token();
        if (tk == null) { return; }
        api().rpc("garmin_breath", {"p_token" => tk, "p_rec" => rec}, new Lang.Method(Net, :onBreath));
    }

    function onBreath(code, data) {
        if (M.breath != null) {
            M.breath.saved = (code == 200);
        }
        WatchUi.requestUpdate();
    }
}

// Espelho ao vivo do Wim Hof: manda o estado da respiração pelo canal secreto da conta
// (o mesmo que o site e o PC escutam). Não grava nada no banco.
module Live {
    var busy = false;
    var lastSend = 0;

    function ch() {
        if (M.st == null || M.st["ch"] == null) { return null; }
        var c = M.st["ch"];
        return (c instanceof Lang.String && c.length() > 0) ? c : null;
    }

    (:typecheck(false))
    function send(p) {
        var c = ch();
        if (c == null || busy) { return; }
        busy = true;
        lastSend = System.getTimer();
        var opts = {
            :method => Communications.HTTP_REQUEST_METHOD_POST,
            :headers => {
                "Content-Type" => Communications.REQUEST_CONTENT_TYPE_JSON,
                "apikey" => Cfg.KEY
            },
            :responseType => Communications.HTTP_RESPONSE_CONTENT_TYPE_TEXT_PLAIN
        };
        try {
            Communications.makeWebRequest(Cfg.URL + "/realtime/v1/api/broadcast",
                {"messages" => [{"topic" => c, "event" => "breath", "payload" => p, "private" => false}]},
                opts, new Lang.Method(Live, :onResp));
        } catch (e) {
            busy = false;
        }
    }

    function onResp(code, data) as Void {
        busy = false;
    }
}
