import Toybox.Application;
import Toybox.Background;
import Toybox.Lang;
import Toybox.System;
import Toybox.Time;
import Toybox.WatchUi;

// Mesmo banco do site e do app (só a chave pública)
(:background)
module Cfg {
    const URL = "https://xargqlgqzoisfbqychmt.supabase.co";
    const KEY = "sb_publishable_BTbPBF1vEaUQs9t6s1kw4w_gdwB_DXE";
    const EVERY = 300;   // 5 min, o mínimo do Garmin
    // chave fixa do mostrador: apps instalados pelo cabo não têm configurações no Garmin Connect,
    // então o mostrador já sai conectado (a chave é liberada uma vez no Supabase)
    const FTK = "cff_085f90a17888fe5df83db6a46d43baf0";

    // agenda a próxima conferência: rodando, cai 30 s depois do fim (o app já registrou e avisou);
    // pausado, a cada 10 min. Nunca antes de 5 min da última.
    function schedule(running, left) {
        try {
            var now = Time.now().value();
            var at = now + EVERY * 2;
            if (running) {
                var l = left + 30;
                if (l < 1) { l = 1; }
                var n = (l - 1) / EVERY;
                at = now + l - n * EVERY;
            }
            var last = Background.getLastTemporalEventTime();
            if (last != null && at < last.value() + EVERY + 1) { at = last.value() + EVERY + 1; }
            Background.registerForTemporalEvent(new Time.Moment(at));
        } catch (e) { }
    }
}

(:background)
class FaceApp extends Application.AppBase {
    function initialize() {
        AppBase.initialize();
    }

    function onStart(state) {
    }

    function onStop(state) {
    }

    function getServiceDelegate() {
        return [new FaceService()];
    }

    function getInitialView() {
        // primeira vez (ou sem agenda): confere assim que o Garmin deixar
        if (Background.getTemporalEventRegisteredTime() == null) { soon(); }
        return [new FaceView()];
    }

    // código digitado no app Garmin Connect: conecta o quanto antes
    function onSettingsChanged() {
        soon();
        WatchUi.requestUpdate();
    }

    hidden function soon() {
        try {
            var now = Time.now().value();
            var at = now + 2;
            var last = Background.getLastTemporalEventTime();
            if (last != null && at < last.value() + Cfg.EVERY + 1) { at = last.value() + Cfg.EVERY + 1; }
            Background.registerForTemporalEvent(new Time.Moment(at));
        } catch (e) { }
    }

    // o segundo plano mandou: {"tk": chave nova (ao conectar), "d": estado, "bad": código inválido, "off": desconectado}
    function onBackgroundData(data) {
        if (data instanceof Lang.Dictionary) {
            try {
                if (data["tk"] != null) {
                    Application.Storage.setValue("tk", data["tk"]);
                    Application.Properties.setValue("code", "");
                }
                if (data["off"] == true) {
                    Application.Storage.deleteValue("tk");
                    Application.Storage.deleteValue("d");
                }
                if (data["bad"] == true) {
                    Application.Properties.setValue("code", "");
                    Application.Storage.setValue("bad", true);
                } else {
                    Application.Storage.deleteValue("bad");
                }
                if (data["d"] != null) {
                    Application.Storage.setValue("d", data["d"]);
                    Application.Storage.setValue("dw", Time.now().value());
                }
            } catch (e) { }
        }
        WatchUi.requestUpdate();
    }
}
