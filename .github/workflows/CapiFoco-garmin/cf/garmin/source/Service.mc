import Toybox.ActivityMonitor;
import Toybox.Application;
import Toybox.Background;
import Toybox.Communications;
import Toybox.Lang;
import Toybox.System;
import Toybox.SensorHistory;
import Toybox.Time;
import Toybox.Time.Gregorian;
import Toybox.UserProfile;

// Agenda a próxima conferência em segundo plano.
// Rodando: a cada 5 min, caindo exatamente no fim do pomodoro. Pausado: a cada 5 min.
(:background)
module Bg {
    const EVERY = 300;   // 5 min, o mínimo que o Garmin permite

    // running: se o timer está andando; left: segundos que faltam
    function schedule(running, left) {
        if (!(Toybox has :Background)) { return; }
        try {
            var now = Time.now().value();
            var at = now + EVERY;
            if (running && left > 0) {
                var n = (left - 1) / EVERY;        // quantas paradas de 5 min ainda cabem antes do fim
                at = now + left - n * EVERY + 2;
            }
            // o Garmin só aceita 5 min depois da última conferência: nunca pede antes disso
            var last = Background.getLastTemporalEventTime();
            if (last != null && at < last.value() + EVERY + 1) { at = last.value() + EVERY + 1; }
            Background.registerForTemporalEvent(new Time.Moment(at));
        } catch (e) { }
    }

    // resumo do glance: [modo, rodando, fim em segundos epoch ou segundos restantes, tarefa]
    function glance(t) {
        var left = t["left"];
        if (left == null) { left = 0; }
        left = left / 1000;
        var run = t["r"] == true;
        return [t["m"], run, run ? Time.now().value() + left : left, t["tt"]];
    }
}

(:background)
class CapiService extends System.ServiceDelegate {
    function initialize() {
        ServiceDelegate.initialize();
    }

    (:typecheck(false))
    function onTemporalEvent() as Void {
        var tk = Store.token();
        if (tk == null) {
            Background.deleteTemporalEvent();
            Background.exit(null);
            return;
        }
        var opts = {
            :method => Communications.HTTP_REQUEST_METHOD_POST,
            :headers => {
                "Content-Type" => Communications.REQUEST_CONTENT_TYPE_JSON,
                "apikey" => Cfg.KEY
            },
            :responseType => Communications.HTTP_RESPONSE_CONTENT_TYPE_JSON
        };
        Communications.makeWebRequest(Cfg.URL + "/rest/v1/rpc/garmin_bg",
            {"p_token" => tk, "p_tz" => System.getClockTime().timeZoneOffset}, opts, method(:onResp));
    }

    function onResp(code, data) as Void {
        if (code != 200 || !(data instanceof Lang.Dictionary) || data["t"] == null) {
            // sem conexão: tenta de novo em 5 min
            Bg.schedule(false, 0);
            Background.exit(null);
            return;
        }
        var t = data["t"];
        var left = t["left"] == null ? 0 : t["left"] / 1000;
        Bg.schedule(t["r"] == true, left);
        var fin = data["fin"];
        if (fin != null && (Background has :requestApplicationWake)) {
            var msg = fin.equals("focus") ? "Pomodoro concluído! Abrir o CapiFoco?" : "Pausa acabou! Abrir o CapiFoco?";
            Background.requestApplicationWake(msg);
        }
        gl = Bg.glance(t);
        sendHealth(t["tt"]);
    }

    // ---------- saúde: passos, Body Battery, estresse, FC em repouso (a cada 30 min) ----------
    hidden var gl = null;

    (:typecheck(false))
    function sendHealth(dummy) as Void {
        var slot = Time.now().value() / 1800;
        var last = null;
        try { last = Application.Storage.getValue("hs"); } catch (e) { }
        if (last != null && last == slot) { Background.exit(gl); return; }
        try { Application.Storage.setValue("hs", slot); } catch (e) { }
        var d = {};
        try {
            var a = ActivityMonitor.getInfo();
            if (a.steps != null) { d["steps"] = a.steps; }
            if (a.stepGoal != null) { d["goal"] = a.stepGoal; }
            if (a.calories != null) { d["kcalTot"] = a.calories; }
            if (a.distance != null) { d["m"] = a.distance / 100; }
            if ((a has :floorsClimbed) && a.floorsClimbed != null) { d["floors"] = a.floorsClimbed; }
            if ((a has :activeMinutesDay) && a.activeMinutesDay != null) { d["act"] = a.activeMinutesDay.total; }
        } catch (e) { }
        try {
            if ((Toybox has :SensorHistory) && (SensorHistory has :getBodyBatteryHistory)) {
                var it = SensorHistory.getBodyBatteryHistory({:period => 1});
                var s = it.next();
                if (s != null && s.data != null) { d["bb"] = s.data.toNumber(); }
            }
            if ((Toybox has :SensorHistory) && (SensorHistory has :getStressHistory)) {
                var it2 = SensorHistory.getStressHistory({:period => 1});
                var s2 = it2.next();
                if (s2 != null && s2.data != null) { d["stress"] = s2.data.toNumber(); }
            }
        } catch (e) { }
        try {
            var pr = UserProfile.getProfile();
            if ((pr has :restingHeartRate) && pr.restingHeartRate != null) { d["rest"] = pr.restingHeartRate; }
        } catch (e) { }
        var g = Gregorian.info(Time.now(), Time.FORMAT_SHORT);
        var day = g.year.format("%04d") + "-" + g.month.format("%02d") + "-" + g.day.format("%02d");
        var opts = {
            :method => Communications.HTTP_REQUEST_METHOD_POST,
            :headers => {
                "Content-Type" => Communications.REQUEST_CONTENT_TYPE_JSON,
                "apikey" => Cfg.KEY
            },
            :responseType => Communications.HTTP_RESPONSE_CONTENT_TYPE_JSON
        };
        Communications.makeWebRequest(Cfg.URL + "/rest/v1/rpc/health_put",
            {"p_token" => Store.token(), "p_day" => day, "p_src" => "garmin", "p_data" => d}, opts, method(:onHealth));
    }

    function onHealth(code, data) as Void {
        Background.exit(gl);
    }
}
