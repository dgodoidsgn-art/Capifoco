import AppIntents
import ActivityKit
import Foundation

/// Atributos da Live Activity (o timer fixo na tela bloqueada / notificações)
struct CapiActivity: ActivityAttributes {
    struct ContentState: Codable, Hashable {
        var mode: String
        var running: Bool
        var up: Bool
        var endsAt: Double
        var startAt: Double
        var left: Double
        var duration: Double
        var task: String
        var poms: Int
        var goal: Int

        init(_ s: Snap) {
            mode = s.mode; running = s.running; up = s.up; endsAt = s.endsAt; startAt = s.startAt
            left = s.left; duration = s.duration; task = s.task; poms = s.poms; goal = s.goal
        }
        var snap: Snap {
            var s = Snap(); s.mode = mode; s.running = running; s.up = up; s.endsAt = endsAt; s.startAt = startAt
            s.left = left; s.duration = duration; s.task = task; s.poms = poms; s.goal = goal; return s
        }
    }
    var name: String = "CapiFoco"
}

/// Play/pausa a partir do widget ou da Live Activity. Como é uma LiveActivityIntent,
/// o sistema roda no processo do app (abre em segundo plano se preciso).
struct ToggleTimerIntent: LiveActivityIntent {
    static var title: LocalizedStringResource = "Iniciar ou pausar o timer"
    static var description = IntentDescription("Inicia ou pausa o foco, a pausa ou o Flow do CapiFoco.")
    static var openAppWhenRun: Bool = false

    init() {}

    func perform() async throws -> some IntentResult {
        await Engine.command("toggle")
        return .result()
    }
}

