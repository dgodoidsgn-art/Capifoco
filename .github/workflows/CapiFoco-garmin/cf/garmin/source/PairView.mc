import Toybox.Graphics;
import Toybox.Lang;
import Toybox.WatchUi;

// Conectar ao CapiFoco com o código de 6 dígitos que aparece no site (Ajustes)
class PairView extends WatchUi.View {
    var digits = [0, 0, 0, 0, 0, 0];
    var pos = 0;
    var msg = null;
    var busy = false;

    function initialize() {
        View.initialize();
    }

    function onUpdate(dc) {
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_BLACK);
        dc.clear();
        var w = dc.getWidth();
        var h = dc.getHeight();
        var cx = w / 2;
        U.text(dc, cx, h * 0.2, Graphics.FONT_XTINY, U.FOCUS, "Conectar CapiFoco");
        U.text(dc, cx, h * 0.3, Graphics.FONT_XTINY, U.GRAY, "código em Ajustes no site");

        var step = 32;
        var x0 = cx - step * 5 / 2;
        for (var i = 0; i < 6; i++) {
            var x = x0 + i * step;
            var col = i == pos ? U.FOCUS : (i < pos ? Graphics.COLOR_WHITE : U.GRAY);
            U.text(dc, x, h * 0.5, Graphics.FONT_NUMBER_MILD, col, digits[i].toString());
            if (i == pos) {
                dc.setColor(U.FOCUS, Graphics.COLOR_TRANSPARENT);
                dc.fillRectangle(x - 10, h * 0.5 + 22, 20, 3);
            }
        }
        if (msg != null) {
            U.text(dc, cx, h * 0.72, Graphics.FONT_XTINY, busy ? U.GRAY : U.RED, msg);
        }
        U.text(dc, cx, h * 0.84, Graphics.FONT_XTINY, U.DARK, "UP/DOWN muda · START ok");
    }

    function code() {
        var s = "";
        for (var i = 0; i < 6; i++) { s += digits[i].toString(); }
        return s;
    }

    function submit() {
        busy = true;
        msg = "Conectando...";
        Net.api().rpc("garmin_pair", {"p_code" => code()}, method(:onPair));
        WatchUi.requestUpdate();
    }

    function onPair(rc, data) {
        busy = false;
        if (rc == 200 && data instanceof Lang.Dictionary && data["token"] != null) {
            Store.setToken(data["token"]);
            var v = new MainView();
            WatchUi.switchToView(v, new MainDelegate(v), WatchUi.SLIDE_IMMEDIATE);
            return;
        }
        if (rc < 0) {
            msg = "Abra o Garmin Connect no celular";
        } else if (data instanceof Lang.Dictionary && data["error"] != null && data["error"].equals("muitas_tentativas")) {
            msg = "Muitas tentativas. Espere 15 min";
        } else {
            msg = "Código inválido ou vencido";
        }
        pos = 5;
        WatchUi.requestUpdate();
    }
}

class PairDelegate extends WatchUi.BehaviorDelegate {
    hidden var v;

    function initialize(view) {
        BehaviorDelegate.initialize();
        v = view;
    }

    // UP: +1
    function onPreviousPage() {
        if (v.busy) { return true; }
        v.digits[v.pos] = (v.digits[v.pos] + 1) % 10;
        WatchUi.requestUpdate();
        return true;
    }

    // DOWN: -1
    function onNextPage() {
        if (v.busy) { return true; }
        v.digits[v.pos] = (v.digits[v.pos] + 9) % 10;
        WatchUi.requestUpdate();
        return true;
    }

    // START: próximo dígito / conectar
    function onSelect() {
        if (v.busy) { return true; }
        if (v.pos < 5) {
            v.pos += 1;
        } else {
            v.submit();
        }
        WatchUi.requestUpdate();
        return true;
    }

    // BACK: dígito anterior (no primeiro, sai do app)
    function onBack() {
        if (v.pos > 0 && !v.busy) {
            v.pos -= 1;
            v.msg = null;
            WatchUi.requestUpdate();
            return true;
        }
        return false;
    }

    function onMenu() {
        return true;
    }
}
