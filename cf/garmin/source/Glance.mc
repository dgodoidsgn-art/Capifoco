import Toybox.Application;
import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Time.Gregorian;
import Toybox.Time;
import Toybox.WatchUi;

// Resumo rápido na lista de glances (rolando a partir do mostrador)
(:glance)
class CapiGlance extends WatchUi.GlanceView {

    function initialize() {
        GlanceView.initialize();
    }

    function onUpdate(dc) {
        var h = dc.getHeight();
        dc.setColor(0x00AA55, Graphics.COLOR_TRANSPARENT);   // verde do app
        dc.drawText(0, h * 0.3, Graphics.FONT_XTINY, "CapiFoco", Graphics.TEXT_JUSTIFY_LEFT | Graphics.TEXT_JUSTIFY_VCENTER);

        var g = Application.Storage.getValue("g");
        var line = "Toque para conectar";
        if (g instanceof Lang.Array && g.size() >= 3) {
            var m = g[0];
            var label = "Foco";
            if (m != null && m.equals("short")) { label = "Pausa"; }
            if (m != null && m.equals("long")) { label = "Pausa longa"; }
            if (g[1] == true) {
                var left = g[2] - Time.now().value();
                line = left > 0 ? label + " · " + ((left + 59) / 60) + " min" : label + " · acabou";
            } else {
                line = label + " · pausado";
            }
        }
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        dc.drawText(0, h * 0.72, Graphics.FONT_TINY, line, Graphics.TEXT_JUSTIFY_LEFT | Graphics.TEXT_JUSTIFY_VCENTER);
    }
}
