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
// Visual do app novo: fundo preto, anel grosso com a bolinha branca na ponta, hexágonos no Wim Hof,
// verde no foco e azul nas pausas e na retenção. Nenhum número encosta no anel.
class MainView extends WatchUi.View {
    const PAGES = 4;
    var page = 0;
    var cur = 0;
    hidden var ui;
    hidden var tick = 0;
    hidden var fast = false;
    hidden var lastTry = -100000;
    // hexágono de cantos arredondados (raio 1), calculado uma vez só
    hidden var hexU = [];

    function initialize() {
        View.initialize();
        ui = new Timer.Timer();
        if (M.breath == null) { M.breath = new Breath(); }
        FL.load();
        buildHex();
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

    // raio do círculo livre de dentro do anel (o texto nunca passa dele)
    hidden function inner(cx) {
        return cx - 26;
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

    // anel igual ao do app: trilho grosso escuro, arco grosso com a ponta redonda e a bolinha branca na ponta.
    // sweep 0..1 a partir do topo, no sentido do relógio
    hidden function dial(dc, cx, cy, sweep, col) {
        var ra = cx - 14;
        var pw = 12;
        dc.setPenWidth(pw);
        dc.setColor(U.trackOf(col), Graphics.COLOR_TRANSPARENT);
        dc.drawCircle(cx, cy, ra);
        if (sweep > 0.003) {
            dc.setColor(col, Graphics.COLOR_TRANSPARENT);
            if (sweep >= 0.997) {
                dc.drawCircle(cx, cy, ra);
            } else {
                var endDeg = 90 - (sweep * 360).toNumber();
                if (endDeg < 0) { endDeg += 360; }
                dc.drawArc(cx, cy, ra, Graphics.ARC_CLOCKWISE, 90, endDeg);
                dc.fillCircle(cx, cy - ra, pw / 2);   // ponta redonda no topo
            }
            // bolinha branca na ponta, com um respiro preto em volta
            var a = Math.toRadians(90 - sweep * 360);
            var kx = (cx + ra * Math.cos(a)).toNumber();
            var ky = (cy - ra * Math.sin(a)).toNumber();
            dc.setColor(Graphics.COLOR_BLACK, Graphics.COLOR_TRANSPARENT);
            dc.fillCircle(kx, ky, 10);
            dc.setColor(Graphics.COLOR_WHITE, Graphics.COLOR_TRANSPARENT);
            dc.fillCircle(kx, ky, 8);
        }
        dc.setPenWidth(1);
    }

    // hexágono de cantos arredondados, igual ao do Wim Hof do app (24 pontos)
    hidden function buildHex() {
        var vx = [];
        var vy = [];
        for (var i = 0; i < 6; i++) {
            var a = Math.toRadians(i * 60);
            vx.add(Math.cos(a));
            vy.add(Math.sin(a));
        }
        for (var j = 0; j < 6; j++) {
            var p = (j + 5) % 6;
            var n = (j + 1) % 6;
            var ax = vx[j] + (vx[p] - vx[j]) * 0.22;
            var ay = vy[j] + (vy[p] - vy[j]) * 0.22;
            var bx = vx[j] + (vx[n] - vx[j]) * 0.22;
            var by = vy[j] + (vy[n] - vy[j]) * 0.22;
            for (var k = 0; k < 4; k++) {
                var t = k / 3.0;
                var u = 1.0 - t;
                hexU.add([u * u * ax + 2 * u * t * vx[j] + t * t * bx, u * u * ay + 2 * u * t * vy[j] + t * t * by]);
            }
        }
    }

    hidden function hex(dc, cx, cy, r, col) {
        var pts = [];
        for (var q = 0; q < hexU.size(); q++) {
            var pt = hexU[q];
            pts.add([(cx + pt[0] * r).toNumber(), (cy + pt[1] * r).toNumber()]);
        }
        dc.setColor(col, Graphics.COLOR_TRANSPARENT);
        dc.fillPolygon(pts);
    }

    // 0 = ar solto (camadas encolhidas), 1 = pulmão cheio (camadas abertas)
    hidden function openOf(sc) {
        var o = (sc - 0.56) / 0.44;
        if (o < 0) { o = 0.0; }
        if (o > 1) { o = 1.0; }
        return o;
    }

    // tracinhos dos pomodoros do dia, como no card Hoje do app (com um respiro onde fica a pausa longa).
    // o foco rodando agora aparece em verde-claro
    hidden function daySegs(dc, cx, y, w, live) {
        var day = (M.st != null && M.st["day"] != null) ? M.st["day"] : {};
        var tot = day["tot"] != null ? day["tot"] : 10;
        var aft = day["aft"] != null ? day["aft"] : 5;
        var full = day["full"] != null ? day["full"] : 0;
        if (full > tot) { tot = full; }
        if (tot < 1) { tot = 1; }
        var bw = U.chord(w, y, 36);
        var gap = 4;
        var extra = aft < tot ? 6 : 0;
        var sw = (bw - (tot - 1) * gap - extra) / tot;
        if (sw < 3) { sw = 3; }
        var x = cx - bw / 2;
        for (var i = 0; i < tot; i++) {
            var col = i < full ? U.FOCUS : (i == full && live ? U.CYAN : U.DARK);
            dc.setColor(col, Graphics.COLOR_TRANSPARENT);
            dc.fillRoundedRectangle(x, y - 3, sw, 6, 3);
            x += sw + gap;
            if (i == aft - 1) { x += extra; }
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

        // em cima: o nome da etapa (como no app); com UP, a hora e o batimento
        var yTop = cy - (rin * 0.58).toNumber();
        if (info) {
            var bpm = bpmNow();
            line(dc, cx, cy, yTop, rin, fx, Graphics.COLOR_WHITE, clockNow() + (bpm != null ? "  " + bpm + " bpm" : ""));
        } else if (M.err != null && M.offline()) {
            line(dc, cx, cy, yTop, rin, fx, U.GRAY, "offline");
        } else {
            var paused = !running && left > 0 && left < dur - 1000;
            line(dc, cx, cy, yTop, rin, fx, focus ? U.GRAY : col, U.modeLabel(mode) + (paused ? " · pausado" : ""));
        }

        // tempo grande: a maior fonte que couber dentro do arco
        var txt = U.clock(left);
        var tf = fitFont(dc, txt, cy, cy - 4, rin, [Graphics.FONT_NUMBER_HOT, Graphics.FONT_NUMBER_MEDIUM, Graphics.FONT_NUMBER_MILD]);
        U.text(dc, cx, cy - 4, tf, running ? Graphics.COLOR_WHITE : U.GRAY, txt);

        // embaixo, uma linha só
        var ySub = cy + (rin * 0.56).toNumber();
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
        } else if (focus) {
            line(dc, cx, cy, ySub, rin, fx, U.DARK, "de " + U.clock(dur));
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

        var yTop = cy - (rin * 0.58).toNumber();
        line(dc, cx, cy, yTop, rin, fx, U.FOCUS, FL.run ? "Flow" : "Flow · pausado");

        var s = el;
        var txt = s >= 3600 ? (s / 3600) + ":" + U.two((s / 60) % 60) + ":" + U.two(s % 60) : U.two(s / 60) + ":" + U.two(s % 60);
        var tf = fitFont(dc, txt, cy, cy - 4, rin, [Graphics.FONT_NUMBER_HOT, Graphics.FONT_NUMBER_MEDIUM, Graphics.FONT_NUMBER_MILD]);
        U.text(dc, cx, cy - 4, tf, FL.run ? Graphics.COLOR_WHITE : U.GRAY, txt);

        var ySub = cy + (rin * 0.56).toNumber();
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

        // início: os 4 hexágonos parados, as 30 respirações no meio e START para começar
        if (ph.equals("setup")) {
            U.text(dc, cx, (h * 0.13).toNumber(), fx, U.FOCUS, "Wim Hof");
            var rs = (w * 0.34).toNumber();
            hex(dc, cx, cy, rs, U.DEEP);
            hex(dc, cx, cy, rs * 0.86, U.FOCUS);
            hex(dc, cx, cy, rs * 0.72, U.LIGHT);
            hex(dc, cx, cy, rs * 0.58, Graphics.COLOR_BLACK);
            var n0 = b.breaths().toString();
            var rf = (rs * 0.58 * 0.8).toNumber();
            var nf = fitFont(dc, n0, cy, cy - 8, rf, [Graphics.FONT_NUMBER_MEDIUM, Graphics.FONT_NUMBER_MILD, Graphics.FONT_LARGE]);
            U.text(dc, cx, cy - 8, nf, Graphics.COLOR_WHITE, n0);
            U.text(dc, cx, cy + 22, fx, U.LIGHT, "START");
            U.text(dc, cx, (h * 0.87).toNumber(), fx, U.GRAY, b.rounds() + " rodadas de " + b.breaths());
            return;
        }

        // fim: melhor retenção em destaque e as rodadas embaixo
        if (ph.equals("done")) {
            U.text(dc, cx, (h * 0.20).toNumber(), Graphics.FONT_TINY, U.FOCUS, "Concluído");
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

        // hexágonos como no app: 3 camadas que abrem e fecham com a respiração (a de fora vem
        // um pouquinho depois, em onda) e a face preta fixa no meio. Verde respirando, azul na retenção.
        var hold = ph.equals("hold");
        var c1 = hold ? U.BLUE_DEEP : U.DEEP;
        var c2 = hold ? U.BLUE2 : U.FOCUS;
        var c3 = hold ? U.BLUE : U.LIGHT;
        var col = c3;
        var big0 = (w * 0.42).toNumber();
        var face = big0 * 0.58;
        var o1 = openOf(b.scaleAt(140));
        var o2 = openOf(b.scaleAt(70));
        var o3 = openOf(b.scaleAt(0));
        hex(dc, cx, cy, big0 * (0.70 + 0.30 * o1), c1);
        hex(dc, cx, cy, big0 * 0.86 * (0.767 + 0.233 * o2), c2);
        hex(dc, cx, cy, big0 * 0.72 * (0.861 + 0.139 * o3), c3);
        hex(dc, cx, cy, face, Graphics.COLOR_BLACK);

        // rodadas: pontinhos no topo (branco = feita, cor da fase = atual)
        var n = b.rounds();
        for (var k = 1; k <= n; k++) {
            var dx = cx + (k - (n + 1) / 2.0) * 16;
            dc.setColor(k < b.round ? Graphics.COLOR_WHITE : (k == b.round ? col : U.DARK), Graphics.COLOR_TRANSPARENT);
            dc.fillCircle(dx, h * 0.07, k == b.round ? 4 : 3);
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
            label = "Segure o ar";
        } else {
            label = "Solte";
        }
        var rin = (face * 0.8).toNumber();
        if (big.length() > 0) {
            var bf = fitFont(dc, big, cy, cy - 8, rin, [Graphics.FONT_NUMBER_MEDIUM, Graphics.FONT_NUMBER_MILD, Graphics.FONT_LARGE]);
            U.text(dc, cx, cy - 8, bf, Graphics.COLOR_WHITE, big);
        }
        line(dc, cx, cy, big.length() > 0 ? cy + 24 : cy, rin, fx, col, label);

        // batimentos: discreto, embaixo da esfera
        var yHr = (h * 0.92).toNumber();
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
    // como no app: o anel mostra quanto falta para o próximo marco; no meio o "Dia" grande,
    // embaixo o tempo exato contando (dias, horas, minutos e segundos) e o próximo marco
    hidden function drawPhase(dc) {
        var w = dc.getWidth();
        var h = dc.getHeight();
        var cx = w / 2;
        var cy = h / 2;
        var rin = inner(cx);
        var fx = Graphics.FONT_XTINY;
        var ph = M.st != null ? M.st["ph"] : null;
        if (ph == null) {
            dial(dc, cx, cy, 0.0, U.FOCUS);
            line(dc, cx, cy, cy - 12, rin, Graphics.FONT_SMALL, U.FOCUS, "Nova fase");
            line(dc, cx, cy, cy + 16, rin, fx, U.GRAY, M.st == null ? "carregando..." : "comece pelo app");
            return;
        }
        var el = ph["el"] + (System.getTimer() - M.at) / 1000;
        var name = ph["name"] != null ? ph["name"] : "Nova fase";
        var yName = cy - (rin * 0.72).toNumber();
        var yLab = cy - (rin * 0.46).toNumber();
        var yBig = cy - 2;
        var yHms = cy + (rin * 0.44).toNumber();
        var yNext = cy + (rin * 0.68).toNumber();

        // agendada: contagem regressiva, anel vazio
        if (el < 0) {
            var s0 = -el;
            var d0 = s0 / 86400;
            var hms0 = U.two((s0 / 3600) % 24) + ":" + U.two((s0 / 60) % 60) + ":" + U.two(s0 % 60);
            dial(dc, cx, cy, 0.0, U.FOCUS);
            line(dc, cx, cy, yName, rin, fx, U.FOCUS, name);
            line(dc, cx, cy, yLab, rin, fx, U.GRAY, "COMEÇA EM");
            var t0 = d0 > 0 ? d0.toString() : hms0;
            var f0 = fitFont(dc, t0, cy, yBig, rin, [Graphics.FONT_NUMBER_HOT, Graphics.FONT_NUMBER_MEDIUM, Graphics.FONT_NUMBER_MILD]);
            U.text(dc, cx, yBig, f0, Graphics.COLOR_WHITE, t0);
            if (d0 > 0) { line(dc, cx, cy, yHms, rin, Graphics.FONT_TINY, Graphics.COLOR_WHITE, (d0 == 1 ? "dia e " : "dias e ") + hms0); }
            return;
        }

        var pd = M.phaseDay();
        var day = pd != null ? pd[0] : 1;
        var ck = System.getClockTime();
        var dayF = day + (ck.hour * 3600 + ck.min * 60 + ck.sec) / 86400.0;
        var nx = 0;
        var pv = 1;
        for (var i = 0; i < U.MILES.size(); i++) {
            var mi = U.MILES[i];
            if (mi <= day) { pv = mi; } else if (nx == 0) { nx = mi; }
        }
        var frac = 1.0;
        if (nx > 0) { frac = (dayF - pv) / (nx - pv); }
        if (frac < 0) { frac = 0.0; }
        if (frac > 1) { frac = 1.0; }
        dial(dc, cx, cy, frac, U.FOCUS);

        line(dc, cx, cy, yName, rin, fx, U.FOCUS, name);
        line(dc, cx, cy, yLab, rin, fx, U.GRAY, "DIA");
        var dt = day.toString();
        var df = fitFont(dc, dt, cy, yBig, rin, [Graphics.FONT_NUMBER_HOT, Graphics.FONT_NUMBER_MEDIUM, Graphics.FONT_NUMBER_MILD]);
        U.text(dc, cx, yBig, df, Graphics.COLOR_WHITE, dt);

        var d = el / 86400;
        var hms = d + "d " + U.two((el / 3600) % 24) + "h " + U.two((el / 60) % 60) + "m " + U.two(el % 60) + "s";
        var hf = fitFont(dc, hms, cy, yHms, rin, [Graphics.FONT_TINY, Graphics.FONT_XTINY]);
        U.text(dc, cx, yHms, hf, Graphics.COLOR_WHITE, hms);
        line(dc, cx, cy, yNext, rin, fx, U.GRAY, nx > 0 ? "próximo: " + U.mileTxt(nx) : "todos os marcos");
    }

    // ---------------- 3 · Relatório do foco (hoje) ----------------
    hidden function drawReport(dc) {
        var w = dc.getWidth();
        var h = dc.getHeight();
        var cx = w / 2;
        var fx = Graphics.FONT_XTINY;
        var st = M.st;
        U.text(dc, cx, (h * 0.16).toNumber(), fx, U.FOCUS, "Hoje");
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
        var yb = (h * 0.30).toNumber();
        U.text(dc, cx, yb, Graphics.FONT_LARGE, Graphics.COLOR_WHITE, U.fit(dc, Graphics.FONT_LARGE, big, U.chord(w, yb, 20)));
        U.text(dc, cx, (h * 0.42).toNumber(), fx, U.GRAY, full + " de " + tot + " pomodoros");
        daySegs(dc, cx, (h * 0.52).toNumber(), w, live != null);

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

        var y = (h * 0.66).toNumber();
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
