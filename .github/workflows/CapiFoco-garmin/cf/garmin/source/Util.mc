import Toybox.Attention;
import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Math;
import Toybox.Time;
import Toybox.Time.Gregorian;

module U {
    // preto, branco, verde no foco e azul nas pausas, como no app novo
    // (paleta da tela MIP do Forerunner: só cores puras, sem degradê nem transparência)
    const FOCUS = 0x00AA55;     // verde do foco, do arco e dos botões
    const LIGHT = 0x55FFAA;     // verde-claro (camada de dentro dos hexágonos, textos de apoio)
    const CYAN = 0xAAFFAA;      // verde bem claro (foco ao vivo na linha do dia)
    const DEEP = 0x005500;      // verde escuro: trilho dos anéis e camada de fora
    const BLUE = 0x55AAFF;      // azul das pausas e da retenção
    const BLUE2 = 0x0055AA;
    const BLUE_DEEP = 0x000055; // trilho azul
    const SHORT = 0x55AAFF;     // pausa
    const LONG = 0x55AAFF;      // pausa longa
    const GRAY = 0xAAAAAA;
    const DARK = 0x555555;
    const RED = 0xFF5555;       // só erros e coração
    const TRACK = 0x555555;     // trilho fino dos anéis
    const TRACK2 = 0x555555;
    const DIM = 0xAAAAAA;
    const BREATH_BG = 0x005500;  // esfera da respiração
    const HOLD_BG = 0x000000;
    const HOLD = 0x000000;       // esfera da retenção (só o aro)

    // vibrações diferentes para cada aviso (dá para saber sem olhar)
    const VIBE_FOCUS = [100, 500, 0, 200, 100, 500, 0, 200, 100, 500];          // foco acabou: 3 médias
    const VIBE_BREAK = [100, 1000, 0, 300, 100, 1000];                          // pausa acabou: 2 longas
    const VIBE_WARN = [50, 80, 0, 150, 50, 80];                                 // falta 1 min: 2 curtinhas
    const VIBE_DAY = [100, 1200, 0, 300, 80, 150, 0, 120, 80, 150, 0, 120, 80, 150];  // dia completo: 1 longa + 3 curtas
    const VIBE_TAP = [60, 80, 0, 80, 60, 80];                                   // tarefa concluída

    function eq(a, b) {
        return a != null && a.equals(b);
    }

    // marcos da Nova fase (dias), os mesmos do app
    const MILES = [1, 3, 7, 14, 21, 30, 45, 60, 90, 120, 180, 270, 365, 500, 730, 1000, 1095, 1825];

    function mileTxt(n) {
        if (n == 365) { return "1 ano"; }
        if (n == 730) { return "2 anos"; }
        if (n == 1095) { return "3 anos"; }
        if (n == 1825) { return "5 anos"; }
        return "dia " + n;
    }

    // trilho escuro do anel, no tom da cor do arco
    function trackOf(col) {
        if (col == BLUE) { return BLUE_DEEP; }
        return DEEP;
    }

    function modeColor(m) {
        if (eq(m, "short")) { return SHORT; }
        if (eq(m, "long")) { return LONG; }
        return FOCUS;
    }

    function modeLabel(m) {
        if (eq(m, "short")) { return "Pausa"; }
        if (eq(m, "long")) { return "Pausa longa"; }
        return "Foco";
    }

    // sábado? (no sábado a pausa longa é a academia, nos outros dias é o almoço)
    function sat() {
        return Gregorian.info(Time.now(), Time.FORMAT_SHORT).day_of_week == 7;
    }

    function two(n) {
        return n.format("%02d");
    }

    // 49:59 ou 3:29:59
    function clock(ms) {
        if (ms < 0) { ms = 0; }
        var s = (ms + 999) / 1000;
        var h = s / 3600;
        var m = (s / 60) % 60;
        var ss = s % 60;
        if (h > 0) { return h + ":" + two(m) + ":" + two(ss); }
        return m + ":" + two(ss);
    }

    // 45min, 2h, 2h10
    function mins(m) {
        if (m < 60) { return m + "min"; }
        if (m % 60 == 0) { return (m / 60) + "h"; }
        return (m / 60) + "h" + two(m % 60);
    }

    function cut(s, n) {
        if (s == null) { return ""; }
        if (s.length() <= n) { return s; }
        return s.substring(0, n - 2) + "..";
    }

    // pares [intensidade, ms, intensidade, ms...]
    function vibe(p) {
        if (!(Attention has :vibrate)) { return; }
        var v = [];
        for (var i = 0; i + 1 < p.size(); i += 2) {
            v.add(new Attention.VibeProfile(p[i], p[i + 1]));
        }
        Attention.vibrate(v);
    }

    function light() {
        if (Attention has :backlight) {
            try { Attention.backlight(true); } catch (e) { }
        }
    }

    // pontinhos da direita mostrando a tela atual
    function dots(dc, cur, n) {
        var x = dc.getWidth() - 33;
        var y0 = dc.getHeight() / 2 - (n - 1) * 7;
        for (var i = 0; i < n; i++) {
            dc.setColor(i == cur ? Graphics.COLOR_WHITE : DARK, Graphics.COLOR_TRANSPARENT);
            dc.fillCircle(x, y0 + i * 14, i == cur ? 4 : 3);
        }
    }

    // largura da tela redonda na altura y, menos uma folga de cada lado
    function chord(w, y, pad) {
        var r = w / 2.0;
        var d = y - r;
        var c = r * r - d * d;
        if (c <= 0) { return 0; }
        return (2 * Math.sqrt(c) - 2 * pad).toNumber();
    }

    // corta o texto com ".." até caber na largura (em pixels)
    function fit(dc, font, s, maxW) {
        if (s == null) { return ""; }
        if (maxW <= 0 || dc.getTextWidthInPixels(s, font) <= maxW) { return s; }
        var t = s;
        while (t.length() > 1 && dc.getTextWidthInPixels(t + "..", font) > maxW) {
            t = t.substring(0, t.length() - 1);
        }
        return t + "..";
    }

    function text(dc, x, y, font, color, s) {
        dc.setColor(color, Graphics.COLOR_TRANSPARENT);
        dc.drawText(x, y, font, s, Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
    }
}
