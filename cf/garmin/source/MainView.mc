import Toybox.Activity;
import Toybox.Graphics;
import Toybox.Lang;
import Toybox.Math;
import Toybox.System;
import Toybox.Time;
import Toybox.Time.Gregorian;
import Toybox.Timer;
import Toybox.WatchUi;

// Quatro telas (UP e DOWN trocam), iguais às do Galaxy Watch:
// 0 Foco (Pomodoro ou Flow), 1 Wim Hof, 2 Nova fase, 3 Relatório do foco.
// Fundo preto, detalhes em branco e verde; nenhum número encosta no arco ou nas marcas.
class MainView extends WatchUi.View {
    const PAGES = 4;
    var page = 0;
    var cur = 0;
    hidden var ui;
    hidden var tick = 0;
    hidden var fast = false;
    hidden var lastTry = -100000;
    // seno e cosseno das 60 marcas, calculados uma vez só (economiza bateria a cada segundo)
    hidden var tcos = new [60];
    hidden var tsin = new [60];

    function initialize() {
        View.initialize();
        ui = new Timer.Timer();
        if (M.breath == null) { M.breath = new Breath(); }
        FL.load();
        for (var i = 0; i < 60; i++) {
            var a = Math.toRadians(i * 6 - 90);
            tcos[i] = Math.cos(a);
            tsin[i] = Math.sin(a);
        }
        M.loadCache();   // abre na hora com o último estado; o banco confirma logo depois
    }

    function onShow() {
        startTimer(false);
        Net.refresh();
    }

    function onHide() {
        ui.stop();
        M.saveCache();
    }

    // Wim Hof em andamento
    function breathing() {
        return M.breath.active();
    }

    hidden function startTimer(f) {
        ui.stop();
        fast = f;
        ui.start(method(:onTick), f ? 100 : 1000, true);
    }

    function onTick() as Void {
        if (M.unpair) {
            M.unpair = false;
            Net.unpair();
            Store.clear();
            M.st = null;
            var p = new PairView();
            WatchUi.switchToView(p, new PairDelegate(p), WatchUi.SLIDE_IMMEDIATE);
            return;
        }
        // 10 quadros por segundo só enquanto a esfera da respiração anima; no resto, 1 por segundo
        var b = M.breath;
        var wantFast = page == 1 && b.active() && b.animating();
        if (wantFast != fast) { startTimer(wantFast); }
        tick += 1;
        checkEnd();
        warnBreak();
        nag();
        b.beat();
        if (FL.on && FL.run && tick % 5 == 0) { FL.check(); }
        // confere o banco a cada 15 s com o timer andando, 60 s parado (fora da respiração)
        var t = M.timer();
        var every = (t != null && t["r"] == true) ? 15 : 60;
        if (!breathing() && tick % every == 0 && !Net.api().pending()) {
            Net.refresh();
        }
        // o relatório muda pouco
        if (page == 3 && tick % 5 != 0) { return; }
        WatchUi.requestUpdate();
    }

    // o tempo acabou: vibra na hora e pede ao banco para registrar e passar para a próxima etapa
    hidden function checkEnd() {
        var t = M.timer();
        if (t == null || t["r"] != true || M.leftMs() > 0) { return; }
        if (M.cached) { return; }   // espera o banco confirmar antes de registrar
        var e = t["e"];
        if (e == null) { return; }
        if (!e.equals(M.vibedEnd)) {
            M.vibedEnd = e;
            U.light();
            var day = (M.st != null && M.st["day"] != null) ? M.st["day"] : {};
            var full = day["full"] != null ? day["full"] : 0;
            var tot = day["tot"] != null ? day["tot"] : 10;
            if (U.eq(t["m"], "focus") && full + 1 >= tot) {
                U.vibe(U.VIBE_DAY);      // último foco do dia
            } else if (U.eq(t["m"], "focus")) {
                U.vibe(U.VIBE_FOCUS);    // foco acabou (a pausa começa sozinha)
            } else {
                U.vibe(U.VIBE_BREAK);    // pausa acabou: hora de apertar START
            }
            M.nagAt = System.getTimer();
            M.nagN = 0;
            if (!breathing()) { page = 0; }
            // passa para a próxima etapa na hora, mesmo sem conexão; o banco confirma depois
            M.advance();
        }
        var now = System.getTimer();
        if (!M.completing && now - lastTry > 8000) {
            lastTry = now;
            M.completing = true;
            Net.act("complete", e);
        }
    }

    // falta 1 minuto para a pausa acabar: dois toques leves (só nas pausas; no foco nada antes do fim)
    hidden function warnBreak() {
        var t = M.timer();
        if (t == null || t["r"] != true || U.eq(t["m"], "focus") || M.cached) { return; }
        var dur = t["dur"];
        var e = t["e"];
        if (dur == null || dur <= 120000 || e == null || e.equals(M.warnedEnd)) { return; }
        var l = M.leftMs();
        if (l > 60000 || l < 2000) { return; }
        M.warnedEnd = e;
        U.light();
        U.vibe(U.VIBE_WARN);
    }

    // alerta mais firme: se nenhum botão foi apertado, vibra de novo em +1 min e +2 min
    hidden function nag() {
        if (M.nagAt == 0) { return; }
        var t = M.timer();
        if (t != null && t["r"] == true && M.leftMs() > 0) { M.nagAt = 0; return; }   // já começou a próxima etapa
        if (System.getTimer() - M.nagAt < 60000 * (M.nagN + 1)) { return; }
        M.nagN += 1;
        U.light();
        U.vibe(U.VIBE_BREAK);
        if (M.nagN >= 2) { M.nagAt = 0; }
    }

    function onUpdate(dc) {
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_BLACK);
        dc.clear();
        if (dc has :setAntiAlias) { dc.setAntiAlias(true); }
        if (page == 0) {
            if (FL.on) { drawFlow(dc); } else { drawTimer(dc); }
        } else if (page == 1) {
            drawBreath(dc);
        } else if (page == 2) {
            drawPhase(dc);
        } else {
            drawReport(dc);
        }
        if (!breathing()) { U.dots(dc, page, PAGES); }
    }

    // ---------------- desenho comum ----------------
    hidden function clockNow() {
        var c = System.getClockTime();
        return U.two(c.hour) + ":" + U.two(c.min);
    }

    hidden function minuteNow() {
        var c = System.getClockTime();
        return c.hour * 60 + c.min;
    }

    // raio do círculo livre de dentro (o texto nunca passa dele)
    hidden function inner(cx) {
        return cx - 36;
    }

    // largura livre dentro de um círculo de raio rin, a uma distância dy do centro
    hidden function ich(rin, dy) {
        if (dy < 0) { dy = -dy; }
        var c = rin * rin - dy * dy;
        if (c <= 0) { return 0; }
        return (2 * Math.sqrt(c)).toNumber();
    }

    // a maior fonte (da lista) em que o texto cabe inteiro no círculo livre, conferindo as bordas de cima e de baixo
    hidden function fitFont(dc, s, cy, y, rin, fonts) {
        for (var i = 0; i < fonts.size(); i++) {
            var f = fonts[i];
            var half = dc.getFontHeight(f) * 0.36;   // números ocupam ~72% da altura da fonte
            var dy1 = y - half - cy;
            var dy2 = y + half - cy;
            if (dy1 < 0) { dy1 = -dy1; }
            if (dy2 < 0) { dy2 = -dy2; }
            var dy = dy1 > dy2 ? dy1 : dy2;
            if (dc.getTextWidthInPixels(s, f) <= ich(rin, dy)) { return f; }
        }
        return fonts[fonts.size() - 1];
    }

    // texto pequeno que cabe no círculo livre naquela altura (corta com ".." se precisar)
    hidden function line(dc, cx, cy, y, rin, font, col, s) {
        var dy = y - cy;
        if (dy < 0) { dy = -dy; }
        var w = ich(rin, dy + dc.getFontHeight(font) / 2) - 6;
        if (w <= 0) { return; }
        U.text(dc, cx, y, font, col, U.fit(dc, font, s, w));
    }

    // mostrador igual ao do PC e do Galaxy: 12 marcas brancas na borda, trilho fino
    // e o arco verde (sweep 0..1, do topo no sentido do relógio) com a bolinha na ponta
    hidden function dial(dc, cx, cy, sweep, col) {
        var ro = cx - 3;
        for (var i = 0; i < 12; i++) {
            var k = i * 5;
            var major = i % 3 == 0;
            var len = major ? 10 : 6;
            dc.setPenWidth(major ? 3 : 2);
            dc.setColor(major ? Graphics.COLOR_WHITE : U.GRAY, Graphics.COLOR_TRANSPARENT);
            dc.drawLine((cx + tcos[k] * (ro - len)).toNumber(), (cy + tsin[k] * (ro - len)).toNumber(),
                (cx + tcos[k] * ro).toNumber(), (cy + tsin[k] * ro).toNumber());
        }
        var ra = cx - 21;
        dc.setPenWidth(2);
        dc.setColor(U.DARK, Graphics.COLOR_TRANSPARENT);
        dc.drawCircle(cx, cy, ra);
        if (sweep > 0.003) {
            dc.setPenWidth(7);
            dc.setColor(col, Graphics.COLOR_TRANSPARENT);
            if (sweep >= 0.997) {
                dc.drawCircle(cx, cy, ra);
            } else {
                var endDeg = 90 - (sweep * 360).toNumber();
                if (endDeg < 0) { endDeg += 360; }
                dc.drawArc(cx, cy, ra, Graphics.ARC_CLOCKWISE, 90, endDeg);
            }
            // bolinha na ponta: branca com aro verde
            var a = Math.toRadians(90 - sweep * 360);
            var kx = (cx + ra * Math.cos(a)).toNumber();
            var ky = (cy - ra * Math.sin(a)).toNumber();
            dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
            dc.fillCircle(kx, ky, 6);
            dc.setPenWidth(2);
            dc.setColor(col, Graphics.COLOR_TRANSPARENT);
            dc.drawCircle(kx, ky, 6);
        }
        dc.setPenWidth(1);
    }

    // pontinhos dos pomodoros do dia (com um respiro onde fica a pausa longa)
    hidden function dayDots(dc, cx, y) {
        var day = (M.st != null && M.st["day"] != null) ? M.st["day"] : {};
        var tot = day["tot"] != null ? day["tot"] : 10;
        var aft = day["aft"] != null ? day["aft"] : 5;
        var full = day["full"] != null ? day["full"] : 0;
        if (full > tot) { tot = full; }
        var step = 12;
        var gap = 8;
        var width = (tot - 1) * step + (aft < tot ? gap : 0);
        var x = cx - width / 2;
        for (var i = 0; i < tot; i++) {
            if (i < full) {
                dc.setColor(U.FOCUS, Graphics.COLOR_TRANSPARENT);
                dc.fillCircle(x, y, 4);
            } else {
                dc.setColor(U.DARK, Graphics.COLOR_TRANSPARENT);
                dc.fillCircle(x, y, 3);
            }
            x += step;
            if (i == aft - 1) { x += gap; }
        }
    }

    hidden function bpmNow() {
        try {
            var ai = Activity.getActivityInfo();
            if (ai != null && ai.currentHeartRate != null && ai.currentHeartRate > 0) { return ai.currentHeartRate; }
        } catch (e) { }
        return null;
    }

    // ---------------- 0 · Pomodoro ----------------
    // o arco começa fechado e vai abrindo com o tempo. Tela limpa: o tempo e, embaixo, a tarefa.
    // UP no foco mostra a hora e o batimento por 5 s.
    var infoUntil = 0;

    hidden function drawTimer(dc) {
        var w = dc.getWidth();
        var h = dc.getHeight();
        var cx = w / 2;
        var cy = h / 2;
        var rin = inner(cx);
        var fx = Graphics.FONT_XTINY;
        var t = M.timer();
        if (t == null) {
            dial(dc, cx, cy, 0.0, U.FOCUS);
            line(dc, cx, cy, cy - 10, rin, Graphics.FONT_TINY, Graphics.COLOR_WHITE, M.err != null ? "Sem conexão" : "Carregando...");
            line(dc, cx, cy, cy + 18, rin, fx, U.GRAY, clockNow());
            return;
        }
        var mode = t["m"];
        var focus = U.eq(mode, "focus");
        var col = U.modeColor(mode);
        var left = M.leftMs();
        var dur = t["dur"];
        if (dur == null || dur <= 0) { dur = 1; }
        var rem = left.toFloat() / dur;
        if (rem < 0) { rem = 0.0; }
        if (rem > 1) { rem = 1.0; }
        var running = t["r"] == true;
        var info = System.getTimer() < infoUntil;

        dial(dc, cx, cy, rem, col);

        var day = (M.st != null && M.st["day"] != null) ? M.st["day"] : {};
        var full = day["full"] != null ? day["full"] : 0;
        var tot = day["tot"] != null ? day["tot"] : 10;
        var dayDone = full >= tot && !running && focus;

        // em cima: só nas pausas (o nome) ou com UP (hora e batimento)
        var yTop = cy - (rin * 0.62).toNumber();
        if (info) {
            var bpm = bpmNow();
            line(dc, cx, cy, yTop, rin, fx, Graphics.COLOR_WHITE, clockNow() + (bpm != null ? "  " + bpm + " bpm" : ""));
        } else if (!focus) {
            line(dc, cx, cy, yTop, rin, fx, col, U.modeLabel(mode));
        } else if (M.err != null && M.offline()) {
            line(dc, cx, cy, yTop, rin, fx, U.GRAY, "offline");
        }

        // tempo grande: a maior fonte que couber dentro do arco
        var txt = U.clock(left);
        var tf = fitFont(dc, txt, cy, cy - 4, rin, [Graphics.FONT_NUMBER_HOT, Graphics.FONT_NUMBER_MEDIUM, Graphics.FONT_NUMBER_MILD]);
        U.text(dc, cx, cy - 4, tf, running ? Graphics.COLOR_WHITE : U.GRAY, txt);

        // embaixo, uma linha só
        var ySub = cy + (rin * 0.58).toNumber();
        var tt = t["tt"];
        var hasT = tt != null && tt.length() > 0;
        if (dayDone) {
            line(dc, cx, cy, ySub, rin, fx, Graphics.COLOR_WHITE, "dia completo");
        } else if (!focus && running) {
            var end2 = Time.now().add(new Time.Duration(left / 1000));
            var g2 = Gregorian.info(end2, Time.FORMAT_SHORT);
            line(dc, cx, cy, ySub, rin, fx, col, "volta às " + U.two(g2.hour) + ":" + U.two(g2.min));
        } else if (focus && hasT) {
            line(dc, cx, cy, ySub, rin, fx, U.DIM, tt);
        }
    }

    // ---------------- 0 · Flow ----------------
    // conta para cima; o arco enche até completar cada foco de 50 min
    hidden function drawFlow(dc) {
        var w = dc.getWidth();
        var h = dc.getHeight();
        var cx = w / 2;
        var cy = h / 2;
        var rin = inner(cx);
        var fx = Graphics.FONT_XTINY;
        var el = FL.elapsed();
        var frac = (el % FL.BLOCK).toFloat() / FL.BLOCK;
        dial(dc, cx, cy, frac, U.FOCUS);

        var yTop = cy - (rin * 0.62).toNumber();
        line(dc, cx, cy, yTop, rin, fx, U.FOCUS, "Flow");

        var s = el;
        var txt = s >= 3600 ? (s / 3600) + ":" + U.two((s / 60) % 60) + ":" + U.two(s % 60) : U.two(s / 60) + ":" + U.two(s % 60);
        var tf = fitFont(dc, txt, cy, cy - 4, rin, [Graphics.FONT_NUMBER_HOT, Graphics.FONT_NUMBER_MEDIUM, Graphics.FONT_NUMBER_MILD]);
        U.text(dc, cx, cy - 4, tf, FL.run ? Graphics.COLOR_WHITE : U.GRAY, txt);

        var ySub = cy + (rin * 0.58).toNumber();
        var done = el / FL.BLOCK;
        var t = M.timer();
        var tt = t != null ? t["tt"] : null;
        if (done > 0) {
            line(dc, cx, cy, ySub, rin, fx, U.FOCUS, done + (done == 1 ? " foco" : " focos"));
        } else if (tt != null && tt.length() > 0) {
            line(dc, cx, cy, ySub, rin, fx, U.DIM, tt);
        }
    }

    // ---------------- Tarefas (lista usada pelo menu) ----------------
    function taskList() {
        if (M.st == null || M.st["tasks"] == null) { return []; }
        return M.st["tasks"];
    }

    // ---------------- 1 · Wim Hof ----------------
    // pulmões simples (para o botão de começar)
    hidden function lungs(dc, x, y, color) {
        dc.setColor(color, Graphics.COLOR_TRANSPARENT);
        dc.fillEllipse(x - 9, y + 3, 7, 12);
        dc.fillEllipse(x + 9, y + 3, 7, 12);
        dc.fillRectangle(x - 1, y - 13, 3, 12);
    }

    hidden function drawBreath(dc) {
        var w = dc.getWidth();
        var h = dc.getHeight();
        var cx = w / 2;
        var cy = h / 2;
        var b = M.breath;
        var now = System.getTimer();
        var ph = b.phase;
        var fx = Graphics.FONT_XTINY;

        // início: o botão verde e as rodadas
        if (ph.equals("setup")) {
            U.text(dc, cx, (h * 0.18).toNumber(), fx, U.FOCUS, "Wim Hof");
            dc.setColor(U.FOCUS, Graphics.COLOR_TRANSPARENT);
            dc.fillCircle(cx, cy - 10, 38);
            lungs(dc, cx, cy - 10, Graphics.COLOR_BLACK);
            U.text(dc, cx, cy + 46, Graphics.FONT_TINY, Graphics.COLOR_WHITE, b.rounds() + " × " + b.breaths());
            return;
        }

        // fim: melhor retenção em destaque e as rodadas embaixo
        if (ph.equals("done")) {
            U.text(dc, cx, (h * 0.20).toNumber(), Graphics.FONT_TINY, Graphics.COLOR_WHITE, "Concluído");
            var best = 0;
            for (var i = 0; i < b.holds.size(); i++) { if (b.holds[i] > best) { best = b.holds[i]; } }
            var y = (h * 0.38).toNumber();
            for (var j = 0; j < b.holds.size() && j < 4; j++) {
                var x = b.holds[j];
                U.text(dc, cx, y, Graphics.FONT_SMALL, x == best ? U.FOCUS : Graphics.COLOR_WHITE,
                    (j + 1) + "ª   " + (x / 60) + ":" + U.two(x % 60));
                y += 28;
            }
            var hs = b.hrSummary();
            if (hs != null) {
                heart(dc, cx - 50, (h * 0.78).toNumber(), true);
                U.text(dc, cx + 6, (h * 0.78).toNumber(), fx, Graphics.COLOR_WHITE, hs[0] + " · " + hs[1] + "-" + hs[2]);
            }
            if (b.saved != true) {
                U.text(dc, cx, (h * 0.87).toNumber(), fx, U.GRAY, b.saved == null ? "salvando..." : "sem conexão");
            }
            return;
        }

        // esfera verde que enche e esvazia; na retenção fica só o aro claro
        var hold = ph.equals("hold");
        var col = hold ? U.CYAN : U.FOCUS;
        var maxR = (w * 0.36).toNumber();
        dc.setColor(U.DARK, Graphics.COLOR_TRANSPARENT);
        dc.setPenWidth(2);
        dc.drawCircle(cx, cy, maxR);
        var rad = (maxR * b.scale()).toNumber();
        dc.setColor(hold ? U.HOLD_BG : U.BREATH_BG, Graphics.COLOR_TRANSPARENT);
        dc.fillCircle(cx, cy, rad);
        dc.setColor(col, Graphics.COLOR_TRANSPARENT);
        dc.setPenWidth(2);
        dc.drawCircle(cx, cy, rad);
        dc.setPenWidth(1);

        // rodadas: pontinhos no topo (branco = feita, verde = atual)
        var n = b.rounds();
        for (var k = 1; k <= n; k++) {
            var dx = cx + (k - (n + 1) / 2.0) * 16;
            dc.setColor(k < b.round ? Graphics.COLOR_WHITE : (k == b.round ? col : U.DARK), Graphics.COLOR_TRANSPARENT);
            dc.fillCircle(dx, h * 0.10, k == b.round ? 4 : 3);
        }

        var big = "";
        var label = "";
        if (ph.equals("breath")) {
            big = b.breathN.toString();
            if (!b.inhaling) { label = "Solte"; }
            else if (b.breathN >= b.breaths()) { label = "Última"; }
            else if (b.breathN >= b.breaths() - 2) { label = "Quase lá"; }
            else { label = "Inspire"; }
        } else if (hold) {
            var s2 = (now - b.phaseAt) / 1000;
            big = (s2 / 60) + ":" + U.two(s2 % 60);
            label = "Segure";
        } else if (ph.equals("recover")) {
            var left = b.rec() - (now - b.phaseAt) / 1000;
            if (left < 0) { left = 0; }
            big = left.toString();
            label = "Inspire e segure";
        } else {
            label = "Solte";
        }
        var rin = maxR - 8;
        if (big.length() > 0) {
            var bf = fitFont(dc, big, cy, cy - 10, rin, [Graphics.FONT_NUMBER_MEDIUM, Graphics.FONT_NUMBER_MILD, Graphics.FONT_LARGE]);
            U.text(dc, cx, cy - 10, bf, Graphics.COLOR_WHITE, big);
        }
        line(dc, cx, cy, big.length() > 0 ? cy + 28 : cy, rin, Graphics.FONT_TINY, Graphics.COLOR_WHITE, label);

        // batimentos: discreto, embaixo da esfera
        var yHr = (h * 0.90).toNumber();
        var bpm = b.hr;
        var live = bpm != null && bpm > 0;
        heart(dc, cx - 20, yHr, live && (tick % 2 == 0 || fast));
        U.text(dc, cx + 8, yHr, fx, live ? Graphics.COLOR_WHITE : U.GRAY, live ? bpm.toString() : "--");
    }

    // coraçãozinho (cheio = batimento ao vivo)
    hidden function heart(dc, x, y, on) {
        dc.setColor(on ? U.RED : U.GRAY, Graphics.COLOR_TRANSPARENT);
        dc.fillCircle(x - 3, y - 2, 4);
        dc.fillCircle(x + 3, y - 2, 4);
        dc.fillPolygon([[x - 7, y - 1], [x + 7, y - 1], [x, y + 7]]);
    }

    // ---------------- 2 · Nova fase ----------------
    // dias grandes e, embaixo, horas, minutos e segundos contando; as 60 marcas acendem com os segundos
    hidden function drawPhase(dc) {
        var w = dc.getWidth();
        var h = dc.getHeight();
        var cx = w / 2;
        var cy = h / 2;
        var rin = cx - 30;
        var fx = Graphics.FONT_XTINY;
        var ph = M.st != null ? M.st["ph"] : null;
        if (ph == null) {
            secTicks(dc, cx, cy, -1);
            line(dc, cx, cy, cy - 12, rin, Graphics.FONT_SMALL, U.FOCUS, "Nova fase");
            line(dc, cx, cy, cy + 16, rin, fx, U.GRAY, M.st == null ? "carregando..." : "comece pelo app");
            return;
        }
        var el = ph["el"] + (System.getTimer() - M.at) / 1000;
        var name = ph["name"] != null ? ph["name"] : "Nova fase";
        var neg = el < 0;
        var s = neg ? -el : el;
        var d = s / 86400;
        var hh = (s / 3600) % 24;
        var mm = (s / 60) % 60;
        var ss = s % 60;

        secTicks(dc, cx, cy, ss);

        line(dc, cx, cy, cy - (rin * 0.66).toNumber(), rin, fx, U.FOCUS, neg ? "começa em" : name);
        var dt = d.toString();
        var df = fitFont(dc, dt, cy, cy - 18, rin, [Graphics.FONT_NUMBER_HOT, Graphics.FONT_NUMBER_MEDIUM, Graphics.FONT_NUMBER_MILD]);
        U.text(dc, cx, cy - 18, df, Graphics.COLOR_WHITE, dt);
        var yLab = cy + (rin * 0.22).toNumber();
        line(dc, cx, cy, yLab, rin, fx, U.GRAY, d == 1 ? "dia" : "dias");
        var yHms = cy + (rin * 0.48).toNumber();
        var hms = U.two(hh) + "h " + U.two(mm) + "m " + U.two(ss) + "s";
        var hf = fitFont(dc, hms, cy, yHms, rin, [Graphics.FONT_SMALL, Graphics.FONT_TINY, Graphics.FONT_XTINY]);
        U.text(dc, cx, yHms, hf, Graphics.COLOR_WHITE, hms);
        if (!neg) {
            var startSec = Time.now().value() - el;
            var si = Gregorian.info(new Time.Moment(startSec), Time.FORMAT_SHORT);
            line(dc, cx, cy, cy + (rin * 0.74).toNumber(), rin, fx, U.GRAY, "desde " + U.two(si.day) + "/" + U.two(si.month) + "/" + U.two(si.year % 100));
        }
    }

    // 60 marquinhas na borda: as que já passaram neste minuto ficam verdes
    hidden function secTicks(dc, cx, cy, sec) {
        var r = cx - 3;
        for (var i = 0; i < 60; i++) {
            var major = i % 5 == 0;
            var lit = i <= sec;
            var len = major ? 9 : 5;
            dc.setPenWidth(major ? 3 : 2);
            dc.setColor(lit ? U.FOCUS : (major ? U.GRAY : U.DARK), Graphics.COLOR_TRANSPARENT);
            dc.drawLine((cx + tcos[i] * (r - len)).toNumber(), (cy + tsin[i] * (r - len)).toNumber(),
                (cx + tcos[i] * r).toNumber(), (cy + tsin[i] * r).toNumber());
        }
        dc.setPenWidth(1);
    }

    // ---------------- 3 · Relatório do foco (hoje) ----------------
    hidden function drawReport(dc) {
        var w = dc.getWidth();
        var h = dc.getHeight();
        var cx = w / 2;
        var fx = Graphics.FONT_XTINY;
        var st = M.st;
        U.text(dc, cx, (h * 0.17).toNumber(), fx, U.FOCUS, "Relatório · hoje");
        if (st == null) {
            U.text(dc, cx, h / 2, fx, U.GRAY, "carregando...");
            return;
        }
        var day = st["day"] != null ? st["day"] : {};
        var mins = day["min"] != null ? day["min"] : 0;
        var full = day["full"] != null ? day["full"] : 0;
        var tot = day["tot"] != null ? day["tot"] : 10;
        var now = minuteNow();

        // foco rodando agora conta junto (Pomodoro ou Flow)
        var t = M.timer();
        var live = null;
        if (t != null && t["r"] == true && U.eq(t["m"], "focus") && t["dur"] != null) {
            var el = (t["dur"] - M.leftMs()) / 60000;
            if (el > 0) {
                mins += el;
                live = [now - el, now];
            }
        }
        if (FL.on && FL.elapsed() > 0) {
            var fe = (FL.elapsed() - FL.logged * FL.BLOCK) / 60;
            if (fe > 0) { mins += fe; }
            if (FL.run) { live = [now - FL.elapsed() / 60, now]; }
        }
        mins = mins.toNumber();
        var big = mins >= 60 ? (mins / 60) + "h " + U.two(mins % 60) + "min" : mins + " min";
        var yb = (h * 0.33).toNumber();
        U.text(dc, cx, yb, Graphics.FONT_LARGE, Graphics.COLOR_WHITE, U.fit(dc, Graphics.FONT_LARGE, big, U.chord(w, yb, 20)));
        U.text(dc, cx, (h * 0.465).toNumber(), Graphics.FONT_TINY, U.FOCUS, full + " de " + tot + " pomodoros");

        // linha do dia: 8h às 20h (estica se focar antes ou depois)
        var blk = day["blk"] != null ? day["blk"] : [];
        var first = 480;
        var last = now;
        for (var i = 0; i < blk.size(); i++) {
            if (blk[i][0] < first) { first = blk[i][0]; }
            if (blk[i][1] > last) { last = blk[i][1]; }
        }
        var h0 = first / 60;
        if (h0 > 8) { h0 = 8; }
        var h1 = (last + 59) / 60;
        if (h1 < 20) { h1 = 20; }
        if (h1 > 24) { h1 = 24; }
        var lo = h0 * 60.0;
        var span = (h1 - h0) * 60.0;

        var y = (h * 0.60).toNumber();
        var bw = U.chord(w, y, 30);
        var x0 = cx - bw / 2;
        var bh = 10;
        dc.setColor(U.DARK, Graphics.COLOR_TRANSPARENT);
        dc.fillRoundedRectangle(x0, y - bh / 2, bw, bh, 4);
        dc.setColor(U.FOCUS, Graphics.COLOR_TRANSPARENT);
        for (var k = 0; k < blk.size(); k++) {
            var a = x0 + ((blk[k][0] - lo) / span * bw).toNumber();
            var b = x0 + ((blk[k][1] - lo) / span * bw).toNumber();
            if (b - a < 3) { b = a + 3; }
            dc.fillRectangle(a, y - bh / 2, b - a, bh);
        }
        if (live != null) {
            var la = x0 + ((live[0] - lo) / span * bw).toNumber();
            var lb = x0 + ((live[1] - lo) / span * bw).toNumber();
            if (la < x0) { la = x0; }
            if (lb - la < 3) { lb = la + 3; }
            dc.setColor(U.CYAN, Graphics.COLOR_TRANSPARENT);
            dc.fillRectangle(la, y - bh / 2, lb - la, bh);
        }
        var nx = x0 + ((now - lo) / span * bw).toNumber();
        dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
        dc.fillRectangle(nx - 1, y - bh / 2 - 4, 2, bh + 8);

        var yl = y + 17;
        dc.setColor(U.GRAY, Graphics.COLOR_TRANSPARENT);
        dc.drawText(x0, yl, fx, h0 + "h", Graphics.TEXT_JUSTIFY_LEFT | Graphics.TEXT_JUSTIFY_VCENTER);
        dc.drawText(cx, yl, fx, ((h0 + h1) / 2) + "h", Graphics.TEXT_JUSTIFY_CENTER | Graphics.TEXT_JUSTIFY_VCENTER);
        dc.drawText(x0 + bw, yl, fx, h1 + "h", Graphics.TEXT_JUSTIFY_RIGHT | Graphics.TEXT_JUSTIFY_VCENTER);

        dayDots(dc, cx, (h * 0.82).toNumber());
    }
}

class MainDelegate extends WatchUi.BehaviorDelegate {
    hidden var v;

    function initialize(view) {
        BehaviorDelegate.initialize();
        v = view;
    }

    // START
    function onSelect() {
        M.nagAt = 0;
        var b = M.breath;
        if (v.page != 1) {
            // START em qualquer tela (menos Wim Hof) volta ao foco e inicia ou pausa
            if (v.page != 0) { v.page = 0; }
            toggleTimer();
        } else {
            if (b.phase.equals("setup") || b.phase.equals("done")) {
                b.start();
            } else if (b.phase.equals("hold")) {
                b.recover();
            }
        }
        WatchUi.requestUpdate();
        return true;
    }

    hidden function toggleTimer() {
        if (FL.on) {
            U.vibe([50, 40]);
            FL.toggle();
            return;
        }
        var t = M.timer();
        if (t == null) { Net.refresh(); return; }
        U.vibe([50, 40]);
        if (t["r"] == true) {
            t["left"] = M.leftMs();
            t["r"] = false;
            M.at = System.getTimer();
            Net.act("pause", null);
        } else {
            t["r"] = true;
            M.at = System.getTimer();
            Net.act("start", null);
        }
    }

    // BACK: encerra a respiração; nas outras telas volta para o foco; no foco sai do app
    function onBack() {
        M.nagAt = 0;
        var b = M.breath;
        if (v.page == 1 && b.active()) {
            b.stop();
            return true;
        }
        if (v.page == 1 && b.phase.equals("done")) {
            b.phase = "setup";
            WatchUi.requestUpdate();
            return true;
        }
        if (v.page != 0) {
            v.page = 0;
            WatchUi.requestUpdate();
            return true;
        }
        return false;
    }

    // DOWN
    function onNextPage() {
        M.nagAt = 0;
        if (v.breathing()) { return true; }
        if (v.page < 3) { v.page += 1; }
        WatchUi.requestUpdate();
        return true;
    }

    // UP
    function onPreviousPage() {
        M.nagAt = 0;
        if (v.breathing()) { return true; }
        if (v.page > 0) {
            v.page -= 1;
        } else {
            v.infoUntil = System.getTimer() + 5000;   // no foco: mostra a hora e o batimento por 5 s
        }
        WatchUi.requestUpdate();
        return true;
    }

    // segurar UP: menu (trocar Pomodoro/Flow, tarefa, pular pausa...)
    function onMenu() {
        M.nagAt = 0;
        if (v.breathing()) { return true; }
        if (v.page != 1) { Menus.timerMenu(); }
        return true;
    }
}

// confirmação de concluir a tarefa escolhida na tela de tarefas
class DoneDelegate extends WatchUi.ConfirmationDelegate {
    hidden var id;

    function initialize(taskId) {
        ConfirmationDelegate.initialize();
        id = taskId;
    }

    function onResponse(r) {
        if (r == WatchUi.CONFIRM_YES) {
            U.vibe([60, 80, 0, 80, 60, 80]);
            // tira da lista na hora; o banco confirma em seguida
            if (M.st != null && M.st["tasks"] != null) {
                var l = M.st["tasks"];
                var keep = [];
                for (var i = 0; i < l.size(); i++) {
                    if (!U.eq(l[i]["id"], id)) { keep.add(l[i]); }
                }
                M.st["tasks"] = keep;
            }
            Net.act("done", id);
        }
        return true;
    }
}
