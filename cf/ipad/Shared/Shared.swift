import Foundation
import WidgetKit
import UserNotifications

// MARK: - App Group (o SideStore renomeia o grupo para "group.app.capifoco.<TEAMID>")

enum AppGroup {
    static let base = "group.app.capifoco"

    /// O grupo que esta instalação realmente recebeu. Procura no perfil embutido (embedded.mobileprovision)
    /// do app ou da extensão o grupo que começa com o nome-base e usa o primeiro que abre.
    static let id: String? = {
        var cands: [String] = []
        cands.append(contentsOf: provisioned().filter { $0.hasPrefix(base) }.sorted { $0.count > $1.count })
        cands.append(base)
        for c in cands where FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: c) != nil { return c }
        return nil
    }()

    static var defaults: UserDefaults { id.flatMap { UserDefaults(suiteName: $0) } ?? .standard }

    static var folder: URL {
        if let id, let u = FileManager.default.containerURL(forSecurityApplicationGroupIdentifier: id) { return u }
        return FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0]
    }

    /// a equipe (Team ID) que assinou esta instalação
    static let teamID: String? = {
        for p in profiles() { if let t = (p["TeamIdentifier"] as? [String])?.first { return t } }
        return nil
    }()

    private static func provisioned() -> [String] {
        var out: [String] = []
        for p in profiles() {
            if let ent = p["Entitlements"] as? [String: Any], let groups = ent["com.apple.security.application-groups"] as? [String] { out.append(contentsOf: groups) }
        }
        return out
    }

    private static func profiles() -> [[String: Any]] {
        var urls: [URL] = []
        if let u = Bundle.main.url(forResource: "embedded", withExtension: "mobileprovision") { urls.append(u) }
        // numa extensão, o app que a contém fica duas pastas acima (CapiFoco.app/PlugIns/X.appex)
        let host = Bundle.main.bundleURL.deletingLastPathComponent().deletingLastPathComponent()
        urls.append(host.appendingPathComponent("embedded.mobileprovision"))
        var out: [[String: Any]] = []
        for u in urls {
            guard let data = try? Data(contentsOf: u),
                  let s = data.range(of: Data("<?xml".utf8)),
                  let e = data.range(of: Data("</plist>".utf8), in: s.lowerBound..<data.endIndex) else { continue }
            let plist = data[s.lowerBound..<e.upperBound]
            if let obj = try? PropertyListSerialization.propertyList(from: plist, format: nil) as? [String: Any] { out.append(obj) }
        }
        return out
    }
}

// MARK: - Estado do timer (o que o site manda e o que widgets, timer flutuante e avisos leem)

struct TaskItem: Codable, Hashable, Identifiable {
    var id: String
    var title: String
    var cur: Bool = false
}

struct Snap: Codable, Equatable {
    var mode: String = "focus"        // focus · short · long
    var label: String = "Foco"
    var running = false
    var up = false                    // Flow: cronômetro que sobe
    var endsAt: Double = 0            // segundos (epoch) — pomodoro rodando
    var startAt: Double = 0           // segundos (epoch) — Flow rodando (início equivalente)
    var left: Double = 3000           // pausado: segundos que faltam (ou decorridos, no Flow)
    var duration: Double = 3000       // segundos
    var task: String = ""
    var poms = 0
    var minutes = 0
    var goal = 10
    var tasks: [TaskItem] = []
    var updated: Double = 0

    static let empty = Snap()

    var isBreak: Bool { mode != "focus" }
    var title: String { up ? "Flow" : (isBreak ? (mode == "long" ? "Pausa longa" : "Pausa") : "Foco") }

    /// segundos que faltam (pomodoro) ou decorridos (Flow) no instante t
    func value(at t: Date = Date()) -> Double {
        let now = t.timeIntervalSince1970
        if up { return running ? max(0, now - startAt) : left }
        return running ? max(0, endsAt - now) : left
    }
    /// 1 = cheio (anel fechado) → 0 = acabou
    func fraction(at t: Date = Date()) -> Double {
        if up { return 1 }
        guard duration > 0 else { return 0 }
        return min(1, max(0, value(at: t) / duration))
    }
    var endDate: Date { Date(timeIntervalSince1970: endsAt) }
    var startDate: Date { Date(timeIntervalSince1970: startAt) }
    var finished: Bool { !up && running && endsAt <= Date().timeIntervalSince1970 }
    /// sessão em andamento (rodando ou pausada no meio)
    var active: Bool { running || (!up && left > 0 && left < duration - 1) || (up && left > 0) }

    static func clock(_ s: Double) -> String {
        let v = Int(s.rounded(.up)), h = v / 3600, m = (v % 3600) / 60, sec = v % 60
        return h > 0 ? String(format: "%d:%02d:%02d", h, m, sec) : String(format: "%02d:%02d", m, sec)
    }

    /// estado vindo do site (JSON de window.CapiIOS.update)
    static func fromWeb(_ d: [String: Any], previous: Snap) -> Snap {
        var s = previous
        let at = ((d["at"] as? Double) ?? Date().timeIntervalSince1970 * 1000) / 1000
        let leftMs = (d["left"] as? Double) ?? 0
        s.mode = (d["mode"] as? String) ?? "focus"
        s.label = (d["label"] as? String) ?? s.label
        s.running = (d["running"] as? Bool) ?? false
        s.up = (d["up"] as? Bool) ?? false
        s.duration = max(1, ((d["duration"] as? Double) ?? 3_000_000) / 1000)
        s.task = (d["task"] as? String) ?? ""
        if s.running && !s.up { s.endsAt = at + leftMs / 1000 }
        else if s.running && s.up { s.startAt = at - leftMs / 1000 }
        else { s.left = leftMs / 1000 }
        if let t = d["today"] as? [String: Any] {
            s.poms = (t["poms"] as? Int) ?? Int((t["poms"] as? Double) ?? 0)
            s.minutes = (t["min"] as? Int) ?? Int((t["min"] as? Double) ?? 0)
            if let g = t["goal"] as? Double { s.goal = Int(g) } else if let g = t["goal"] as? Int { s.goal = g }
        }
        if let arr = d["tasks"] as? [[String: Any]] {
            s.tasks = arr.compactMap { x in
                guard let id = x["id"] as? String else { return nil }
                return TaskItem(id: id, title: (x["title"] as? String) ?? "", cur: (x["cur"] as? Bool) ?? false)
            }
        }
        s.updated = Date().timeIntervalSince1970
        return s
    }

    /// play/pausa dado fora do app (widget, timer flutuante): vale a partir de agora
    mutating func toggle(at t: Date = Date()) {
        let now = t.timeIntervalSince1970
        if up {
            if running { left = max(0, now - startAt); running = false } else { startAt = now - left; running = true }
        } else {
            if running { left = max(0, endsAt - now); running = false } else { endsAt = now + max(1, left); running = true }
        }
        updated = now
    }
}

// MARK: - Guardar e ler o estado; fila de comandos para o site

enum Store {
    private static let kSnap = "snap", kCmds = "cmds", kSeq = "cmdSeq"

    static func load() -> Snap {
        guard let d = AppGroup.defaults.data(forKey: kSnap), let s = try? JSONDecoder().decode(Snap.self, from: d) else { return .empty }
        return s
    }
    static func save(_ s: Snap) {
        if let d = try? JSONEncoder().encode(s) { AppGroup.defaults.set(d, forKey: kSnap) }
    }

    struct Cmd: Codable { var id: Int; var cmd: String; var at: Double }

    static func enqueue(_ cmd: String) -> Int {
        let ud = AppGroup.defaults
        let id = ud.integer(forKey: kSeq) + 1
        ud.set(id, forKey: kSeq)
        var list = pending()
        list.append(Cmd(id: id, cmd: cmd, at: Date().timeIntervalSince1970 * 1000))
        if let d = try? JSONEncoder().encode(Array(list.suffix(20))) { ud.set(d, forKey: kCmds) }
        return id
    }
    static func pending() -> [Cmd] {
        guard let d = AppGroup.defaults.data(forKey: kCmds), let l = try? JSONDecoder().decode([Cmd].self, from: d) else { return [] }
        return l
    }
    static func drain() -> [Cmd] {
        let l = pending(); AppGroup.defaults.removeObject(forKey: kCmds); return l
    }
}

// MARK: - Aviso de fim de foco/pausa (funciona com o app fechado: é agendado no sistema)

enum Notifier {
    static let id = "capifoco.end"

    static func reschedule(_ s: Snap) {
        let c = UNUserNotificationCenter.current()
        c.removePendingNotificationRequests(withIdentifiers: [id])
        guard s.running, !s.up else { return }
        let dt = s.endsAt - Date().timeIntervalSince1970
        guard dt > 1 else { return }
        let n = UNMutableNotificationContent()
        if s.isBreak {
            n.title = s.mode == "long" ? "Pausa longa concluída" : "Pausa concluída"
            n.body = "Quando quiser, comece o próximo foco."
        } else {
            n.title = "Foco concluído"
            n.body = s.task.isEmpty ? "Bom trabalho. Hora da pausa." : "\(s.task) · hora da pausa."
        }
        n.sound = .default
        n.interruptionLevel = .timeSensitive
        n.threadIdentifier = "capifoco.timer"
        c.add(UNNotificationRequest(identifier: id, content: n, trigger: UNTimeIntervalNotificationTrigger(timeInterval: dt, repeats: false)))
    }
}

// MARK: - Motor: aplica comandos vindos de fora do app e avisa todo mundo

enum Engine {
    /// o app preenche isto para também atualizar a Live Activity, o timer flutuante e o site
    nonisolated(unsafe) static var onChange: ((Snap, _ cmdId: Int?, _ cmd: String?) -> Void)?
    static let darwinName = "app.capifoco.changed"

    /// play/pausa vindo do widget, do timer flutuante ou da Live Activity.
    /// Vale a partir de agora: grava no servidor (a mesma conta do site e do PC) e avisa o site do app.
    static func command(_ cmd: String) async {
        let at = Date().timeIntervalSince1970 * 1000
        var s = Store.load()
        let fresh = onChange != nil && Date().timeIntervalSince1970 - s.updated < 6 * 3600
        // no widget (ou com o app fechado há muito tempo) quem sabe o estado é o servidor
        if !s.up, !fresh, Token.load() != nil, let srv = await Server.state() { s = srv }
        var action = cmd
        if cmd == "toggle" {
            if s.up { action = "toggle" } else { action = s.running ? "pause" : "start" }
            s.toggle()
        }
        Store.save(s)
        let id = Store.enqueue(action)
        Notifier.reschedule(s)
        CFNotificationCenterPostNotification(CFNotificationCenterGetDarwinNotifyCenter(),
                                             CFNotificationName(darwinName as CFString), nil, nil, true)
        onChange?(s, id, action)
        WidgetCenter.shared.reloadAllTimelines()
        if !s.up, action == "start" || action == "pause", Token.load() != nil {
            if let n = await Server.act(action, at: at) {
                var m = n; m.tasks = n.tasks.isEmpty ? s.tasks : n.tasks
                Store.save(m)
            }
            WidgetCenter.shared.reloadAllTimelines()
        }
    }
}
