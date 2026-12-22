import Toybox.Application;
import Toybox.Background;
import Toybox.System;
import Toybox.Lang;
import Toybox.WatchUi;

// Endereço do banco (o mesmo do site e do Galaxy Watch). Só a chave pública.
(:background :glance)
module Cfg {
    const URL = "https://xargqlgqzoisfbqychmt.supabase.co";
    const KEY = "sb_publishable_BTbPBF1vEaUQs9t6s1kw4w_gdwB_DXE";
}

// Dados guardados no relógio (a chave do aparelho e o resumo para o glance)
(:background :glance)
module Store {
    function token() {
        return Application.Storage.getValue("tk");
    }
    function setToken(t) {
        Application.Storage.setValue("tk", t);
    }
    function clear() {
        Application.Storage.deleteValue("tk");
        Application.Storage.deleteValue("g");
        Application.Storage.deleteValue("q");
        Application.Storage.deleteValue("st");
        Application.Storage.deleteValue("sw");
    }
}

(:background)
class CapiApp extends Application.AppBase {
    var fg = false;   // true quando as telas do app estão abertas (não no glance nem no segundo plano)

    function initialize() {
        AppBase.initialize();
    }

    function onStart(state) {
    }

    function onStop(state) {
    }

    // trabalho em segundo plano (app fechado): confere o fim do pomodoro e atualiza o glance
    function getServiceDelegate() {
        return [new CapiService()];
    }

    // o segundo plano terminou e mandou o resumo para o glance
    function onBackgroundData(data) {
        if (data instanceof Lang.Array) {
            try { Application.Storage.setValue("g", data); } catch (e) { }
        }
        if (fg && Store.token() != null) {
            Net.refresh();
        }
        WatchUi.requestUpdate();
    }

    function getInitialView() {
        fg = true;
        if (Store.token() == null) {
            var p = new PairView();
            return [p, new PairDelegate(p)];
        }
        var v = new MainView();
        return [v, new MainDelegate(v)];
    }

    (:glance)
    function getGlanceView() {
        return [new CapiGlance()];
    }
}

function getApp() {
    return Application.getApp();
}
