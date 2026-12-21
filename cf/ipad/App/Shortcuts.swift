import AppIntents
import Foundation

/// Atalho para o app Atalhos / Siri: abre o CapiFoco já no timer
struct OpenFocusIntent: AppIntent {
    static var title: LocalizedStringResource = "Abrir o timer do CapiFoco"
    static var openAppWhenRun: Bool = true
    init() {}
    func perform() async throws -> some IntentResult {
        _ = Store.enqueue("pomodoro")
        return .result()
    }
}

struct CapiShortcuts: AppShortcutsProvider {
    static var appShortcuts: [AppShortcut] {
        AppShortcut(intent: ToggleTimerIntent(), phrases: ["Pausar o \(.applicationName)", "Continuar o \(.applicationName)"],
                    shortTitle: "Play/pausa", systemImageName: "playpause.fill")
        AppShortcut(intent: OpenFocusIntent(), phrases: ["Abrir o timer do \(.applicationName)"],
                    shortTitle: "Abrir timer", systemImageName: "timer")
    }
}
