import SwiftUI
import UIKit
import UserNotifications
import WidgetKit

@main
struct CapiFocoApp: App {
    @UIApplicationDelegateAdaptor(AppDelegate.self) var delegate

    var body: some Scene {
        WindowGroup {
            WebScreen()
                .ignoresSafeArea()
                .onOpenURL { Hub.shared.open($0) }
        }
    }
}

final class AppDelegate: NSObject, UIApplicationDelegate, UNUserNotificationCenterDelegate {
    func application(_ app: UIApplication, didFinishLaunchingWithOptions o: [UIApplication.LaunchOptionsKey: Any]? = nil) -> Bool {
        UNUserNotificationCenter.current().delegate = self
        UNUserNotificationCenter.current().requestAuthorization(options: [.alert, .sound, .badge]) { _, _ in }
        Hub.shared.boot()
        return true
    }

    // com o app aberto e visível, o próprio app já toca o som e mostra o fim: sem banner duplicado.
    // com o app em segundo plano (inclusive com o timer flutuante), o aviso aparece normalmente.
    func userNotificationCenter(_ c: UNUserNotificationCenter, willPresent n: UNNotification) async -> UNNotificationPresentationOptions {
        await MainActor.run { UIApplication.shared.applicationState == .active ? [] : [.banner, .sound, .list] }
    }

    func userNotificationCenter(_ c: UNUserNotificationCenter, didReceive r: UNNotificationResponse) async {
        await MainActor.run { Hub.shared.send("pomodoro") }
    }
}

/// Liga o site (WebView) ao que é nativo: widgets, Live Activity, timer flutuante e avisos.
@MainActor
final class Hub {
    static let shared = Hub()
    weak var web: WebController?
    private(set) var snap = Store.load()
    private var lastWidgetReload = Date.distantPast
    /// comandos que ainda não voltaram confirmados pelo site
    private var waitingAck = 0
    /// depois de entregar um comando, ignora por alguns segundos o estado antigo que o site ainda mandar
    private var holdUntil = Date.distantPast
    private var lastAck = 0

    func boot() {
        Engine.onChange = { s, id, _ in
            Task { @MainActor in Hub.shared.externalChange(s, cmdId: id) }
        }
        let center = CFNotificationCenterGetDarwinNotifyCenter()
        CFNotificationCenterAddObserver(center, nil, { _, _, _, _, _ in
            Task { @MainActor in Hub.shared.reloadFromStore() }
        }, Engine.darwinName as CFString, nil, .deliverImmediately)
        NotificationCenter.default.addObserver(forName: UIApplication.didBecomeActiveNotification, object: nil, queue: .main) { _ in
            Task { @MainActor in Hub.shared.becameActive() }
        }
        LiveTimer.shared.sync(snap)
    }

    /// estado novo vindo do site
    func fromWeb(_ json: String) {
        guard let data = json.data(using: .utf8), let d = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else { return }
        let ack = (d["ack"] as? Int) ?? Int((d["ack"] as? Double) ?? 0)
        lastAck = ack
        if ack < waitingAck && Date() < holdUntil { return }   // ainda é o estado de antes do comando do widget
        if ack >= waitingAck { holdUntil = .distantPast }
        let s = Snap.fromWeb(d, previous: snap)
        apply(s)
    }

    private func apply(_ s: Snap) {
        let changed = s.running != snap.running || s.mode != snap.mode || s.up != snap.up || abs(s.endsAt - snap.endsAt) > 1.5
            || abs(s.startAt - snap.startAt) > 1.5 || abs(s.left - snap.left) > 1.5 || s.task != snap.task || s.poms != snap.poms
            || s.tasks != snap.tasks || s.duration != snap.duration || s.minutes != snap.minutes
        snap = s
        Store.save(s)
        guard changed else { return }
        Notifier.reschedule(s)
        LiveTimer.shared.sync(s)
        PiPTimer.shared.update(s)
        // widgets: o relógio deles corre sozinho; só recarrega quando o estado muda (com folga de 1 s)
        if Date().timeIntervalSince(lastWidgetReload) > 1 { lastWidgetReload = Date(); WidgetCenter.shared.reloadAllTimelines() }
        else { DispatchQueue.main.asyncAfter(deadline: .now() + 1.1) { WidgetCenter.shared.reloadAllTimelines() } }
    }

    /// widget / Live Activity / timer flutuante mudaram o estado
    func externalChange(_ s: Snap, cmdId: Int?) {
        if let cmdId { waitingAck = max(waitingAck, cmdId) }
        snap = s
        LiveTimer.shared.sync(s)
        PiPTimer.shared.update(s)
        flushCommands()
    }

    func reloadFromStore() {
        let s = Store.load()
        let p = Store.pending()
        if let m = p.map(\.id).max() { waitingAck = max(waitingAck, m) }
        snap = s
        LiveTimer.shared.sync(s)
        PiPTimer.shared.update(s)
        flushCommands()
    }

    func becameActive() {
        if waitingAck > lastAck { holdUntil = Date().addingTimeInterval(4) }
        flushCommands()
    }

    /// entrega ao site os comandos dados fora dele (com o horário em que foram dados)
    func flushCommands() {
        guard let web, web.loaded else { return }
        let list = Store.drain()
        if !list.isEmpty { holdUntil = Date().addingTimeInterval(4) }
        for c in list {
            let safe = c.cmd.filter { $0.isLetter || $0.isNumber }
            web.run("window.__capiIOSCmd&&window.__capiIOSCmd('\(safe)',\(Int64(c.at)),\(c.id))")
        }
    }

    /// comando direto (notificação tocada, link de widget)
    func send(_ cmd: String) {
        _ = Store.enqueue(cmd)
        flushCommands()
    }

    /// capifoco://cmd/toggle · capifoco://open/tarefas
    func open(_ url: URL) {
        guard url.scheme == "capifoco" else { return }
        let last = url.lastPathComponent
        if url.host == "cmd" { Engine.command(last) }
        else if url.host == "open" {
            let map = ["tarefas": "task", "respirar": "breath", "flow": "flow", "timer": "pomodoro"]
            if let c = map[last] { send(c) } else if last == "nova" { send("task") }
        }
    }

    func playPauseFromPiP() { Engine.command("toggle") }
}
