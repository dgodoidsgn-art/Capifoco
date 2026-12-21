import Toybox.Activity;
import Toybox.ActivityRecording;
import Toybox.Application;
import Toybox.Attention;
import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Position;
import Toybox.System;
import Toybox.Time;
import Toybox.Timer;
import Toybox.WatchUi;

// ===================== Treinar: musculação e corrida no Forerunner =====================
// As fichas e os intervalados são montados no celular/site; o relógio busca por fit_get,
// grava a atividade no Garmin Connect (FIT) e manda o resumo para o CapiFoco por fit_log.
module Fit {
    var data = null;
    var loading = false;
    var sending = false;
    // treinos de corrida prontos: [nome, aquecer min, repetições, forte s, leve s, soltar min]
    const RUNS = [
        ["Corrida livre", 0, 0, 0, 0, 0],
        ["6x 2min / 1min", 8, 6, 120, 60, 5],
        ["Tiros 10x 1/1", 10, 10, 60, 60, 5],
        ["Ritmo 20 min", 10, 1, 1200, 0, 5]
    ];

    function cached() {
        if (data == null) {
            var d = Application.Storage.getValue("fit");
            if (d instanceof Lang.Dictionary) { data = d; }
        }
        return data;
    }

    function load() {
        var tk = Store.token();
        if (tk == null || loading) { return; }
        loading = true;
        Net.api().rpc("fit_get", {"p_token" => tk}, new Lang.Method(Fit, :onLoad));
        flush();
    }

    function onLoad(code, d) {
        loading = false;
        if (code == 200 && d instanceof Lang.Dictionary && d["ok"] == true) {
            data = d;
            try { Application.Storage.setValue("fit", d); } catch (e) { }
        }
        WatchUi.requestUpdate();
    }

    // guarda o treino feito e manda quando tiver conexão
    function save(kind, rec) {
        var id = kind.substring(0, 1) + Time.now().value().toString() + (System.getTimer() % 1000).toString();
        var q = Application.Storage.getValue("fq");
        if (!(q instanceof Lang.Array)) { q = []; }
        if (q.size() >= 8) { q = q.slice(1, q.size()); }
        q.add([kind, id, rec]);
        Application.Storage.setValue("fq", q);
        flush();
    }

    function flush() {
        if (sending) { return; }
        var tk = Store.token();
        var q = Application.Storage.getValue("fq");
        if (tk == null || !(q instanceof Lang.Array) || q.size() == 0) { return; }
        sending = true;
        Net.api().rpc("fit_log", {"p_token" => tk, "p_kind" => q[0][0], "p_id" => q[0][1], "p_data" => q[0][2]},
            new Lang.Method(Fit, :onSaved));
    }

    function onSaved(code, d) {
        sending = false;
        if (code < 0) { return; }
        var q = Application.Storage.getValue("fq");
        if (q instanceof Lang.Array && q.size() > 0) { Application.Storage.setValue("fq", q.slice(1, q.size())); }
        flush();
    }

    function menu() {
        load();
        var m = new WatchUi.Menu2({:title => "Treinar"});
        m.addItem(new WatchUi.MenuItem("Musculação", "suas fichas", :lift, null));
        m.addItem(new WatchUi.MenuItem("Corrida", "livre ou intervalado", :run, null));
        WatchUi.pushView(m, new FitMenuDelegate(), WatchUi.SLIDE_UP);
    }

    (:typecheck(false))
    function liftMenu() {
        var d = cached();
        var w = d != null ? d["w"] : null;
        var m = new WatchUi.Menu2({:title => "Musculação"});
        if (w == null || w.size() == 0) {
            m.addItem(new WatchUi.MenuItem("Nenhuma ficha", "monte no celular", -1, null));
        } else {
            for (var i = 0; i < w.size(); i++) {
                m.addItem(new WatchUi.MenuItem(U.cut(w[i]["n"], 20), w[i]["ex"].size() + " exercícios", i, null));
            }
        }
        WatchUi.pushView(m, new LiftPickDelegate(), WatchUi.SLIDE_LEFT);
    }

    (:typecheck(false))
    function runMenu() {
        var d = cached();
        var m = new WatchUi.Menu2({:title => "Corrida"});
        for (var i = 0; i < RUNS.size(); i++) {
            m.addItem(new WatchUi.MenuItem(RUNS[i][0], i == 0 ? "sem roteiro" : (RUNS[i][2] + "x"), i, null));
        }
        var r = d != null ? d["r"] : null;
        if (r != null) {
            for (var j = 0; j < r.size(); j++) {
                m.addItem(new WatchUi.MenuItem(U.cut(r[j]["n"], 20), r[j]["k"] + "x " + U.clock(r[j]["on"] * 1000), 100 + j, null));
            }
        }
        WatchUi.pushView(m, new RunPickDelegate(), WatchUi.SLIDE_LEFT);
    }

    // passos do treino de corrida: [tipo, segundos]  tipo: 0 livre, 1 aquecer, 2 forte, 3 leve, 4 soltar
    function steps(warm, n, on, off, cool) {
        var s = [];
        if (warm > 0) { s.add([1, warm * 60]); }
        for (var i = 0; i < n; i++) {
            s.add([2, on]);
            if (off > 0 && i < n - 1) { s.add([3, off]); }
        }
        if (cool > 0) { s.add([4, cool * 60]); }
        return s;
    }

    function kg(v) {
        if (v == null) { return "0"; }
        var f = v.toFloat();
        var i = f.toNumber();
        if ((f - i).abs() < 0.05) { return i.toString(); }
        return f.format("%.1f").toString();
    }
}

class FitMenuDelegate extends WatchUi.Menu2InputDelegate {
    function initialize() { Menu2InputDelegate.initialize(); }
    function onSelect(item) {
        var id = item.getId();
        if (id == :lift) { Fit.liftMenu(); } else if (id == :run) { Fit.runMenu(); }
    }
}

class LiftPickDelegate extends WatchUi.Menu2InputDelegate {
    function initialize() { Menu2InputDelegate.initialize(); }
    (:typecheck(false))
    function onSelect(item) {
        var i = item.getId();
        var d = Fit.cached();
        if (i < 0 || d == null) { return; }
        var v = new LiftView(d["w"][i], d["last"]);
        WatchUi.pushView(v, new LiftDelegate(v), WatchUi.SLIDE_LEFT);
    }
}

class RunPickDelegate extends WatchUi.Menu2InputDelegate {
    function initialize() { Menu2InputDelegate.initialize(); }
    (:typecheck(false))
    function onSelect(item) {
        var i = item.getId();
        var name;
        var st;
        if (i < 100) {
            var r = Fit.RUNS[i];
            name = r[0];
            st = Fit.steps(r[1], r[2], r[3], r[4], r[5]);
        } else {
            var p = Fit.cached()["r"][i - 100];
            name = p["n"];
            st = Fit.steps(p["w"], p["k"], p["on"], p["off"], p["c"]);
        }
        var v = new RunView(name, st);
        WatchUi.pushView(v, new RunDelegate(v), WatchUi.SLIDE_LEFT);
    }
}

// ---------------- Musculação ----------------
class LiftView extends WatchUi.View {
    var w;
    var ex;
    var last;
    var ei = 0;
    var si = 1;
    var reps = 10;
    var kg = 0.0;
    var field = 0;          // 0 = carga, 1 = repetições
    var phase = "work";     // work, rest, done
    var restEnd = 0;
    var restLen = 90;
    var sets = [];
    var t0 = 0;
    var session = null;
    hidden var timer;

    (:typecheck(false))
    function initialize(wk, lastKg) {
        View.initialize();
        w = wk;
        ex = wk["ex"];
        last = lastKg;
        t0 = Time.now().value();
        loadEx();
        timer = new Timer.Timer();
    }

    (:typecheck(false))
    function loadEx() {
        if (ei >= ex.size()) { phase = "done"; return; }
        var e = ex[ei];
        reps = e[2];
        kg = e[3] != null ? e[3].toFloat() : 0.0;
        if (kg <= 0 && last != null && last[e[0]] != null) { kg = last[e[0]].toFloat(); }
        restLen = e[4] != null ? e[4] : 90;
        field = kg > 0 ? 0 : 1;
    }

    (:typecheck(false))
    function onShow() {
        timer.start(method(:onTick), 1000, true);
        if (session == null && (Toybox has :ActivityRecording)) {
            try {
                session = ActivityRecording.createSession({:name => "Musculação", :sport => ActivityRecording.SPORT_TRAINING,
                    :subSport => ActivityRecording.SUB_SPORT_STRENGTH_TRAINING});
                session.start();
            } catch (e) { session = null; }
        }
    }

    function onHide() { timer.stop(); }

    function onTick() as Void {
        if (phase.equals("rest") && Time.now().value() >= restEnd) {
            phase = "work";
            U.vibe(U.VIBE_BREAK);
            try { if (Attention has :playTone) { Attention.playTone(Attention.TONE_INTERVAL_ALERT); } } catch (e) { }
        }
        WatchUi.requestUpdate();
    }

    (:typecheck(false))
    function name() { return ei < ex.size() ? ex[ei][0] : ""; }

    (:typecheck(false))
    function setDone() {
        sets.add({"n" => name(), "set" => si, "reps" => reps, "kg" => kg});
        U.vibe(U.VIBE_TAP);
        if (session != null) { try { session.addLap(); } catch (e) { } }
        if (si < ex[ei][1]) {
            si += 1;
        } else {
            ei += 1;
            si = 1;
            loadEx();
        }
        if (!phase.equals("done") && restLen > 0) {
            phase = "rest";
            restEnd = Time.now().value() + restLen;
        }
    }

    function adjust(dir) {
        if (field == 0) {
            kg += dir * 2.5;
            if (kg < 0) { kg = 0.0; }
        } else {
            reps += dir;
            if (reps < 1) { reps = 1; }
        }
    }

    (:typecheck(false))
    function finish(save) {
        timer.stop();
        if (session != null) {
            try {
                session.stop();
                if (save && sets.size() > 0) { session.save(); } else { session.discard(); }
            } catch (e) { }
            session = null;
        }
        if (save && sets.size() > 0) {
            Fit.save("lift", {"at" => Time.now().value().toLong() * 1000, "wid" => w["id"], "wname" => w["n"],
                "sets" => sets, "dur" => Time.now().value() - t0, "src" => "garmin"});
        }
        WatchUi.popView(WatchUi.SLIDE_RIGHT);
    }

    (:typecheck(false))
    function onUpdate(dc) {
        var wd = dc.getWidth();
        var h = dc.getHeight();
        var cx = wd / 2;
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_BLACK);
        dc.clear();
        var fx = Graphics.FONT_XTINY;
        if (phase.equals("done")) {
            var vol = 0.0;
            for (var i = 0; i < sets.size(); i++) { vol += sets[i]["kg"] * sets[i]["reps"]; }
            U.text(dc, cx, (h * 0.30).toNumber(), Graphics.FONT_SMALL, U.FOCUS, "Treino concluído");
            U.text(dc, cx, (h * 0.48).toNumber(), Graphics.FONT_MEDIUM, Graphics.COLOR_WHITE, sets.size() + " séries");
            U.text(dc, cx, (h * 0.62).toNumber(), fx, U.GRAY, vol.toNumber() + " kg levantados");
            U.text(dc, cx, (h * 0.78).toNumber(), fx, U.FOCUS, "START salva");
            return;
        }
        var e = ex[ei];
        if (phase.equals("rest")) {
            var left = restEnd - Time.now().value();
            if (left < 0) { left = 0; }
            var frac = 1.0 - left.toFloat() / restLen;
            dc.setPenWidth(8);
            dc.setColor(U.TRACK, Graphics.COLOR_TRANSPARENT);
            dc.drawCircle(cx, h / 2, cx - 8);
            dc.setColor(U.SHORT, Graphics.COLOR_TRANSPARENT);
            if (frac > 0.01) { dc.drawArc(cx, h / 2, cx - 8, Graphics.ARC_CLOCKWISE, 90, 90 - (frac * 360).toNumber()); }
            U.text(dc, cx, (h * 0.27).toNumber(), fx, U.SHORT, "Descanso");
            U.text(dc, cx, h / 2 - 4, Graphics.FONT_NUMBER_MEDIUM, Graphics.COLOR_WHITE, U.clock(left * 1000));
            U.text(dc, cx, (h * 0.68).toNumber(), fx, U.GRAY, "Próxima: série " + si + "/" + e[1]);
            U.text(dc, cx, (h * 0.78).toNumber(), fx, U.DIM, U.fit(dc, fx, e[0], U.chord(wd, (h * 0.78).toNumber(), 40)));
            return;
        }
        U.text(dc, cx, (h * 0.17).toNumber(), fx, U.GRAY, "Exercício " + (ei + 1) + "/" + ex.size() + " · série " + si + "/" + e[1]);
        U.text(dc, cx, (h * 0.29).toNumber(), Graphics.FONT_TINY, Graphics.COLOR_WHITE, U.fit(dc, Graphics.FONT_TINY, e[0], U.chord(wd, (h * 0.29).toNumber(), 24)));
        var kc = field == 0 ? U.FOCUS : Graphics.COLOR_WHITE;
        var rc = field == 1 ? U.FOCUS : Graphics.COLOR_WHITE;
        U.text(dc, cx, (h * 0.50).toNumber(), Graphics.FONT_NUMBER_MEDIUM, kc, Fit.kg(kg));
        U.text(dc, cx + (wd * 0.30).toNumber(), (h * 0.50).toNumber(), fx, kc, "kg");
        U.text(dc, cx, (h * 0.68).toNumber(), Graphics.FONT_MEDIUM, rc, "x " + reps);
        U.text(dc, cx, (h * 0.83).toNumber(), fx, U.DIM, "START: série feita");
    }
}

class LiftDelegate extends WatchUi.BehaviorDelegate {
    hidden var v;
    function initialize(view) { BehaviorDelegate.initialize(); v = view; }
    function onSelect() {
        if (v.phase.equals("work")) { v.setDone(); }
        else if (v.phase.equals("rest")) { v.phase = "work"; }
        else { v.finish(true); }
        WatchUi.requestUpdate();
        return true;
    }
    function onPreviousPage() { if (v.phase.equals("work")) { v.adjust(1); WatchUi.requestUpdate(); } return true; }
    function onNextPage() { if (v.phase.equals("work")) { v.adjust(-1); WatchUi.requestUpdate(); } return true; }
    // segurar UP: troca entre carga e repetições
    function onMenu() { if (v.phase.equals("work")) { v.field = 1 - v.field; WatchUi.requestUpdate(); } return true; }
    function onBack() {
        if (v.phase.equals("done")) { v.finish(true); return true; }
        WatchUi.pushView(new WatchUi.Confirmation("Encerrar o treino?"), new LiftEndDelegate(v), WatchUi.SLIDE_IMMEDIATE);
        return true;
    }
}

class LiftEndDelegate extends WatchUi.ConfirmationDelegate {
    hidden var v;
    function initialize(view) { ConfirmationDelegate.initialize(); v = view; }
    function onResponse(r) {
        if (r == WatchUi.CONFIRM_YES) { v.phase = "done"; WatchUi.requestUpdate(); }
        return true;
    }
}

// ---------------- Corrida ----------------
class RunView extends WatchUi.View {
    var name;
    var st;
    var cur = 0;
    var stepT = 0;          // tempo do treino (ms) em que o passo atual começou
    var session = null;
    var running = false;
    var finished = false;
    hidden var timer;
    const LBL = ["Livre", "Aquecimento", "Forte", "Leve", "Soltando"];

    function initialize(n, steps) {
        View.initialize();
        name = n;
        st = steps;
        timer = new Timer.Timer();
    }

    (:typecheck(false))
    function onShow() {
        timer.start(method(:onTick), 1000, true);
        if (session == null) {
            try { Position.enableLocationEvents(Position.LOCATION_CONTINUOUS, method(:onPos)); } catch (e) { }
            try {
                session = ActivityRecording.createSession({:name => "Corrida", :sport => ActivityRecording.SPORT_RUNNING,
                    :subSport => ActivityRecording.SUB_SPORT_GENERIC});
                session.start();
                running = true;
                U.vibe([200, 300]);
            } catch (e) { session = null; }
        }
    }

    function onHide() { timer.stop(); }

    function onPos(info as Position.Info) as Void { }

    (:typecheck(false))
    function tt() {
        var a = Activity.getActivityInfo();
        return (a != null && a.timerTime != null) ? a.timerTime : 0;
    }

    (:typecheck(false))
    function onTick() as Void {
        if (running && !finished && st.size() > 0 && cur < st.size()) {
            var el = tt() - stepT;
            if (el >= st[cur][1] * 1000) {
                stepT += st[cur][1] * 1000;
                cur += 1;
                if (session != null) { try { session.addLap(); } catch (e) { } }
                if (cur >= st.size()) {
                    U.vibe(U.VIBE_DAY);
                } else if (st[cur][0] == 2) {
                    U.vibe([100, 700, 0, 150, 100, 700]);     // forte: 2 longas
                    try { Attention.playTone(Attention.TONE_START); } catch (e) { }
                } else {
                    U.vibe([60, 200, 0, 120, 60, 200, 0, 120, 60, 200]);   // leve: 3 curtas
                    try { Attention.playTone(Attention.TONE_LAP); } catch (e) { }
                }
            } else if (st[cur][1] * 1000 - el <= 3000 && st[cur][1] * 1000 - el > 2000) {
                U.vibe([40, 80]);   // 3 s antes da troca
            }
        }
        WatchUi.requestUpdate();
    }

    function toggle() {
        if (session == null) { return; }
        try {
            if (running) { session.stop(); } else { session.start(); }
            running = !running;
            U.vibe([60, 120]);
        } catch (e) { }
    }

    (:typecheck(false))
    function finish(save) {
        timer.stop();
        try { Position.enableLocationEvents(Position.LOCATION_DISABLE, method(:onPos)); } catch (e) { }
        var a = Activity.getActivityInfo();
        if (session != null) {
            try {
                if (session.isRecording()) { session.stop(); }
                if (save) { session.save(); } else { session.discard(); }
            } catch (e) { }
            session = null;
        }
        if (save && a != null) {
            Fit.save("run", {"at" => Time.now().value().toLong() * 1000, "name" => name,
                "dur" => a.timerTime != null ? a.timerTime / 1000 : 0,
                "m" => a.elapsedDistance != null ? a.elapsedDistance.toNumber() : 0,
                "hr" => a.averageHeartRate, "src" => "garmin"});
        }
        WatchUi.popView(WatchUi.SLIDE_RIGHT);
    }

    (:typecheck(false))
    function onUpdate(dc) {
        var wd = dc.getWidth();
        var h = dc.getHeight();
        var cx = wd / 2;
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_BLACK);
        dc.clear();
        var fx = Graphics.FONT_XTINY;
        var a = Activity.getActivityInfo();
        var t = tt();
        var kind = 0;
        var big = U.clock(t);
        var top = running ? "" : "PAUSADO";
        if (st.size() > 0 && cur < st.size()) {
            kind = st[cur][0];
            var left = st[cur][1] * 1000 - (t - stepT);
            if (left < 0) { left = 0; }
            big = U.clock(left);
            var reps = 0;
            var rep = 0;
            for (var i = 0; i < st.size(); i++) { if (st[i][0] == 2) { reps += 1; if (i <= cur) { rep += 1; } } }
            if (top.length() == 0) { top = LBL[kind] + ((kind == 2 || kind == 3) ? " " + rep + "/" + reps : ""); }
        } else if (st.size() > 0) {
            if (top.length() == 0) { top = "Treino concluído"; }
        } else if (top.length() == 0) {
            top = name;
        }
        var col = kind == 2 ? 0xFF5500 : (kind == 3 ? U.SHORT : U.FOCUS);
        if (kind == 2) {
            dc.setColor(0xFF5500, Graphics.COLOR_TRANSPARENT);
            dc.setPenWidth(6);
            dc.drawCircle(cx, h / 2, cx - 4);
        }
        U.text(dc, cx, (h * 0.18).toNumber(), Graphics.FONT_TINY, running ? col : U.GRAY, top);
        U.text(dc, cx, (h * 0.38).toNumber(), Graphics.FONT_NUMBER_MEDIUM, Graphics.COLOR_WHITE, big);
        var pace = "--:--";
        if (a != null && a.currentSpeed != null && a.currentSpeed > 0.5) { pace = U.clock((1000.0 / a.currentSpeed * 1000).toNumber()); }
        var km = (a != null && a.elapsedDistance != null) ? (a.elapsedDistance / 1000.0).format("%.2f") : "0.00";
        var hr = (a != null && a.currentHeartRate != null) ? a.currentHeartRate.toString() : "--";
        U.text(dc, (wd * 0.30).toNumber(), (h * 0.60).toNumber(), Graphics.FONT_SMALL, Graphics.COLOR_WHITE, pace);
        U.text(dc, (wd * 0.30).toNumber(), (h * 0.70).toNumber(), fx, U.GRAY, "/km");
        U.text(dc, (wd * 0.70).toNumber(), (h * 0.60).toNumber(), Graphics.FONT_SMALL, Graphics.COLOR_WHITE, km);
        U.text(dc, (wd * 0.70).toNumber(), (h * 0.70).toNumber(), fx, U.GRAY, "km");
        U.text(dc, cx, (h * 0.82).toNumber(), fx, U.RED, "FC " + hr + (st.size() > 0 ? "  ·  " + U.clock(t) : ""));
    }
}

class RunDelegate extends WatchUi.BehaviorDelegate {
    hidden var v;
    function initialize(view) { BehaviorDelegate.initialize(); v = view; }
    function onSelect() { v.toggle(); WatchUi.requestUpdate(); return true; }
    function onBack() {
        var m = new WatchUi.Menu2({:title => "Corrida"});
        m.addItem(new WatchUi.MenuItem("Salvar", null, :save, null));
        m.addItem(new WatchUi.MenuItem("Continuar", null, :go, null));
        m.addItem(new WatchUi.MenuItem("Descartar", null, :del, null));
        WatchUi.pushView(m, new RunEndDelegate(v), WatchUi.SLIDE_UP);
        return true;
    }
}

class RunEndDelegate extends WatchUi.Menu2InputDelegate {
    hidden var v;
    function initialize(view) { Menu2InputDelegate.initialize(); v = view; }
    function onSelect(item) {
        var id = item.getId();
        WatchUi.popView(WatchUi.SLIDE_DOWN);
        if (id == :save) { v.finish(true); } else if (id == :del) { v.finish(false); }
    }
}
