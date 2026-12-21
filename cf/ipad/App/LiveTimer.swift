import ActivityKit
import Foundation

/// Timer fixo na tela bloqueada (Live Activity). No iPadOS 26 ele aparece na tela bloqueada;
/// em versões que não mostram Live Activities no iPad, o pedido é simplesmente ignorado pelo sistema.
@MainActor
final class LiveTimer {
    static let shared = LiveTimer()
    private var current: Activity<CapiActivity>?
    private var lastState: CapiActivity.ContentState?

    func sync(_ s: Snap) {
        guard ActivityAuthorizationInfo().areActivitiesEnabled else { return }
        if current == nil { current = Activity<CapiActivity>.activities.first }
        // mostra enquanto há uma sessão em andamento (rodando ou pausada no meio)
        guard s.active else { end(); return }
        let st = CapiActivity.ContentState(s)
        guard st != lastState else { return }
        lastState = st
        let stale: Date? = (s.running && !s.up) ? s.endDate.addingTimeInterval(60) : nil
        let content = ActivityContent(state: st, staleDate: stale, relevanceScore: 100)
        if let a = current {
            Task { await a.update(content) }
        } else {
            current = try? Activity<CapiActivity>.request(attributes: CapiActivity(), content: content, pushType: nil)
        }
    }

    private func end() {
        lastState = nil
        let all = Activity<CapiActivity>.activities
        current = nil
        for a in all { Task { await a.end(nil, dismissalPolicy: .immediate) } }
    }
}
