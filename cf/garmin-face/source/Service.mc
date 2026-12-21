import Toybox.Application;
import Toybox.Background;
import Toybox.Communications;
import Toybox.Lang;
import Toybox.System;

// Segundo plano do mostrador: conecta com o código (uma vez) e busca o resumo a cada poucos minutos
(:background)
class FaceService extends System.ServiceDelegate {
    hidden var newTk = null;

    function initialize() {
        ServiceDelegate.initialize();
    }

    hidden function post(fn, params, cb) {
        var opts = {
            :method => Communications.HTTP_REQUEST_METHOD_POST,
            :headers => {
                "Content-Type" => Communications.REQUEST_CONTENT_TYPE_JSON,
                "apikey" => Cfg.KEY
            },
            :responseType => Communications.HTTP_RESPONSE_CONTENT_TYPE_JSON
        };
        Communications.makeWebRequest(Cfg.URL + "/rest/v1/rpc/" + fn, params, opts, cb);
    }

    (:typecheck(false))
    function onTemporalEvent() as Void {
        var tk = Application.Storage.getValue("tk");
        var code = null;
        try { code = Application.Properties.getValue("code"); } catch (e) { }
        if (code != null) { code = code.toString(); }
        if (code != null && code.length() >= 4) {
            post("garmin_pair", {"p_code" => code}, method(:onPair));
            return;
        }
        if (tk == null) {
            tk = Cfg.FTK;            // sem código: usa a chave fixa do mostrador
            newTk = tk;
        }
        fetch(tk);
    }

    hidden function fetch(tk) {
        post("garmin_face", {"p_token" => tk, "p_tz" => System.getClockTime().timeZoneOffset}, method(:onFace));
    }

    function onPair(code, data) as Void {
        if (code == 200 && data instanceof Lang.Dictionary && data["token"] != null) {
            newTk = data["token"];
            fetch(newTk);
            return;
        }
        Cfg.schedule(false, 0);
        Background.exit(code == 400 ? {"bad" => true} : null);
    }

    function onFace(code, data) as Void {
        var out = {};
        if (newTk != null) { out["tk"] = newTk; }
        if (code == 200 && data instanceof Lang.Dictionary && data["t"] != null) {
            var t = (data as Dictionary)["t"] as Dictionary;
            var left = t["left"] == null ? 0 : t["left"] / 1000;
            Cfg.schedule(t["r"] == true, left);
            out["d"] = data;
        } else {
            if (data instanceof Lang.Dictionary && data["message"] != null
                && data["message"].toString().find("aparelho_desconectado") != null) {
                out["off"] = true;
            }
            Cfg.schedule(false, 0);
        }
        Background.exit(out);
    }
}
