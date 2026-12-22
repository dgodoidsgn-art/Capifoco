import Toybox.Lang;
import Toybox.System;
import Toybox.WatchUi;

module Menus {
    function timerMenu() {
        var t = M.timer();
        var m = new WatchUi.Menu2({:title => "Timer"});
        // concluir a tarefa atual fica em primeiro: segurar UP e apertar START
        if (t != null && t["task"] != null && !U.eq(t["task"], "")) {
            m.addItem(new WatchUi.MenuItem("Concluir tarefa", U.cut(t["tt"], 22), :done, null));
        }
        if (t != null && !U.eq(t["m"], "focus")) {
            m.addItem(new WatchUi.MenuItem("Pular pausa", null, :skip, null));
        }
        // Pomodoro ou Flow (cronômetro livre): troca só com o tempo parado
        if (FL.on) {
            if (FL.elapsed() > 0) { m.addItem(new WatchUi.MenuItem("Encerrar Flow", "salva o tempo focado", :flstop, null)); }
            m.addItem(new WatchUi.MenuItem("Modo Pomodoro", null, :pomo, null));
        } else if (t == null || t["r"] != true) {
            m.addItem(new WatchUi.MenuItem("Modo Flow", "conta para cima", :flow, null));
        }
        m.addItem(new WatchUi.MenuItem("Escolher tarefa", null, :task, null));
        m.addItem(new WatchUi.MenuItem("Resumo do dia", null, :sum, null));
        m.addItem(new WatchUi.MenuItem("Reiniciar", "volta ao início", :reset, null));
        m.addItem(new WatchUi.MenuItem("Atualizar", null, :refresh, null));
        m.addItem(new WatchUi.MenuItem("Desconectar", "do CapiFoco", :unpair, null));
        WatchUi.pushView(m, new TimerMenuDelegate(), WatchUi.SLIDE_UP);
    }

    (:typecheck(false))
    // conclui a tarefa atual na hora (sem confirmação) e já mostra a próxima da lista
    function doneNow() {
        var t = M.timer();
        if (t == null || t["task"] == null) { return; }
        U.vibe(U.VIBE_TAP);
        var cur = t["task"];
        var nextId = null;
        var nextT = "";
        if (M.st["tasks"] != null) {
            var l = M.st["tasks"];
            var keep = [];
            for (var i = 0; i < l.size(); i++) {
                if (!U.eq(l[i]["id"], cur)) {
                    keep.add(l[i]);
                    if (nextId == null) { nextId = l[i]["id"]; nextT = l[i]["t"]; }
                }
            }
            M.st["tasks"] = keep;
        }
        t["task"] = nextId;
        t["tt"] = nextT;
        Net.act("done", null);
        WatchUi.requestUpdate();
    }

    function taskMenu() {
        var m = new WatchUi.Menu2({:title => "Tarefa"});
        var list = M.st != null ? M.st["tasks"] : null;
        if (list != null) {
            for (var i = 0; i < list.size(); i++) {
                var x = list[i];
                var t = M.timer();
                var isCur = t != null && U.eq(t["task"], x["id"]);
                m.addItem(new WatchUi.MenuItem(U.cut(x["t"], 24), isCur ? "em foco agora" : x["n"] + "/" + x["est"] + " pom.", x["id"], null));
            }
        }
        m.addItem(new WatchUi.MenuItem("Sem tarefa", null, "", null));
        WatchUi.pushView(m, new TaskMenuDelegate(), WatchUi.SLIDE_UP);
    }
}

class TimerMenuDelegate extends WatchUi.Menu2InputDelegate {
    function initialize() {
        Menu2InputDelegate.initialize();
    }

    function onSelect(item) {
        var id = item.getId();
        WatchUi.popView(WatchUi.SLIDE_IMMEDIATE);
        if (id == :flow) {
            FL.setMode(true);
        } else if (id == :pomo) {
            FL.setMode(false);
        } else if (id == :flstop) {
            FL.stop();
            U.vibe(U.VIBE_TAP);
        } else if (id == :long) {
            Net.act("long", null);
        } else if (id == :skip) {
            Net.act("skip", null);
        } else if (id == :done) {
            Menus.doneNow();
        } else if (id == :task) {
            Menus.taskMenu();
        } else if (id == :reset) {
            WatchUi.pushView(new WatchUi.Confirmation("Reiniciar o timer?"), new AskDelegate(:reset), WatchUi.SLIDE_IMMEDIATE);
        } else if (id == :sum) {
            WatchUi.pushView(new SummaryView(), new SummaryDelegate(), WatchUi.SLIDE_UP);
        } else if (id == :refresh) {
            Net.refresh();
        } else if (id == :unpair) {
            WatchUi.pushView(new WatchUi.Confirmation("Desconectar este relógio?"), new AskDelegate(:unpair), WatchUi.SLIDE_IMMEDIATE);
        }
    }
}

class TaskMenuDelegate extends WatchUi.Menu2InputDelegate {
    function initialize() {
        Menu2InputDelegate.initialize();
    }

    function onSelect(item) {
        var id = item.getId();
        var t = M.timer();
        if (t != null) {
            t["task"] = id;
            t["tt"] = id.equals("") ? "" : item.getLabel();
        }
        WatchUi.popView(WatchUi.SLIDE_DOWN);
        Net.act("task", id);
        // como o ▶ do site: escolher uma tarefa com o foco parado já começa
        if (t != null && !FL.on && !id.equals("") && t["r"] != true && U.eq(t["m"], "focus")) {
            t["r"] = true;
            M.at = System.getTimer();
            Net.act("start", null);
        }
    }
}

class AskDelegate extends WatchUi.ConfirmationDelegate {
    hidden var what;

    function initialize(w) {
        ConfirmationDelegate.initialize();
        what = w;
    }

    function onResponse(r) {
        if (r == WatchUi.CONFIRM_YES) {
            if (what == :done) {
                Menus.doneNow();
            } else if (what == :reset) {
                Net.act("reset", null);
            } else if (what == :unpair) {
                M.unpair = true;
            }
        }
        return true;
    }
}
