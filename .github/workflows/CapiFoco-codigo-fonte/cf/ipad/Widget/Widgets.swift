import SwiftUI
import WidgetKit
import AppIntents
import ActivityKit

// MARK: - Cores e tipografia (as mesmas do app)

enum Ink {
    static let deep = Color(red: 0.004, green: 0.11, blue: 0.075)       // #011D13
    static let forest = Color(red: 0.0, green: 0.30, blue: 0.21)
    static let acc = Color(red: 0.0, green: 0.49, blue: 0.35)           // #007D5A
    static let mint = Color(red: 0.36, green: 0.86, blue: 0.62)
    static let sea = Color(red: 0.55, green: 0.92, blue: 0.82)
    static let paper = Color(red: 0.925, green: 0.953, blue: 0.941)
    static func pop(_ size: CGFloat, _ w: Font.Weight = .semibold) -> Font {
        let name = w == .regular ? "Poppins-Regular" : (w == .medium ? "Poppins-Medium" : "Poppins-SemiBold")
        return .custom(name, size: size).monospacedDigit()
    }
}

// MARK: - Linha do tempo

struct Entry: TimelineEntry {
    let date: Date
    let snap: Snap
    var ended = false
    var linked = true
}

/// "Editar widget": o código de 6 dígitos (app › Mais › Conectar widgets). Só precisa uma vez.
struct WidgetSetup: WidgetConfigurationIntent {
    static var title: LocalizedStringResource = "Conectar ao CapiFoco"
    static var description = IntentDescription("Abra o CapiFoco › Mais › Conectar widgets e digite aqui o código de 6 dígitos. Só precisa uma vez.")
    @Parameter(title: "Código de 6 dígitos") var code: String?
    init() {}
}

enum Feed {
    /// estado mais recente: servidor (funciona sem a pasta compartilhada e acompanha o PC); se falhar, o que o app guardou
    static func load(code: String?) async -> (Snap, Bool) {
        if Token.load() == nil, let c = code, let t = await Server.pair(code: c) { Token.save(t) }
        if Token.load() != nil, let s = await Server.state() { Store.save(s); return (s, true) }
        let local = Store.load()
        if local.updated > 0 { return (local, true) }
        return (Snap(), Token.load() != nil)
    }

    static func timeline(_ s: Snap, linked: Bool) -> Timeline<Entry> {
        let now = Date()
        var list: [Entry] = []
        if s.running && !s.up && s.endsAt > now.timeIntervalSince1970 {
            // uma entrada por minuto: o anel desenhado acompanha; o número corre sozinho
            var t = now
            while t < s.endDate && list.count < 180 { list.append(Entry(date: t, snap: s, linked: linked)); t = t.addingTimeInterval(60) }
            list.append(Entry(date: s.endDate, snap: s, ended: true, linked: linked))
            return Timeline(entries: list, policy: .after(s.endDate.addingTimeInterval(60)))
        }
        list.append(Entry(date: now, snap: s, linked: linked))
        // sem nada rodando, confere de vez em quando (pega um foco iniciado no PC)
        return Timeline(entries: list, policy: .after(now.addingTimeInterval(15 * 60)))
    }
}

struct Provider: AppIntentTimelineProvider {
    func placeholder(in c: Context) -> Entry { Entry(date: Date(), snap: .sample) }
    func snapshot(for cfg: WidgetSetup, in c: Context) async -> Entry {
        if c.isPreview { return Entry(date: Date(), snap: .sample) }
        let (s, linked) = await Feed.load(code: cfg.code)
        return Entry(date: Date(), snap: s, linked: linked)
    }
    func timeline(for cfg: WidgetSetup, in c: Context) async -> Timeline<Entry> {
        let (s, linked) = await Feed.load(code: cfg.code)
        return Feed.timeline(s, linked: linked)
    }
}

struct QuickProvider: TimelineProvider {
    func placeholder(in c: Context) -> Entry { Entry(date: Date(), snap: .sample) }
    func getSnapshot(in c: Context, completion: @escaping (Entry) -> Void) { completion(Entry(date: Date(), snap: .sample)) }
    func getTimeline(in c: Context, completion: @escaping (Timeline<Entry>) -> Void) {
        completion(Timeline(entries: [Entry(date: Date(), snap: .sample)], policy: .never))
    }
}

extension Snap {
    static var sample: Snap {
        var s = Snap(); s.running = true; s.endsAt = Date().addingTimeInterval(31 * 60 + 12).timeIntervalSince1970
        s.task = "01- logotipo Amplus"; s.poms = 4; s.goal = 10; s.minutes = 200
        s.tasks = [TaskItem(id: "a", title: "01- logotipo Amplus", cur: true), TaskItem(id: "b", title: "02- apresentação Frutas Steffen"),
                   TaskItem(id: "c", title: "03- roteiro do canal"), TaskItem(id: "d", title: "04- leitura: Deep Work")]
        return s
    }
}

// MARK: - Peças

/// o tempo: corre sozinho na tela (sem gastar bateria) quando está rodando
struct TimeText: View {
    let s: Snap
    var ended = false
    var body: some View {
        Group {
            if ended { Text("00:00") }
            else if s.running && !s.up { Text(timerInterval: Date()...max(Date(), s.endDate), countsDown: true, showsHours: false) }
            else if s.running && s.up { Text(timerInterval: s.startDate...Date.distantFuture, countsDown: false) }
            else { Text(Snap.clock(s.left)) }
        }
        .monospacedDigit()
        .contentTransition(.numericText(countsDown: !s.up))
    }
}

/// anel de relógio: começa fechado e vai abrindo
struct Dial: View {
    let s: Snap
    let date: Date
    var ended = false
    var line: CGFloat = 9
    var ticks = true
    var body: some View {
        let frac = ended ? 0 : (s.up ? 1 : s.fraction(at: date))
        ZStack {
            Circle().stroke(Color.white.opacity(0.12), lineWidth: line)
            Circle().trim(from: 0, to: frac)
                .stroke(s.isBreak ? Ink.sea : Ink.mint, style: StrokeStyle(lineWidth: line, lineCap: .round))
                .rotationEffect(.degrees(-90))
            if ticks {
                ForEach(0..<12, id: \.self) { i in
                    Capsule().fill(Color.white.opacity(i % 3 == 0 ? 0.5 : 0.22))
                        .frame(width: 2, height: i % 3 == 0 ? 7 : 4)
                        .offset(y: -1)
                        .frame(maxHeight: .infinity, alignment: .top)
                        .padding(line + 4)
                        .rotationEffect(.degrees(Double(i) * 30))
                }
            }
        }
    }
}

struct PlayButton: View {
    let s: Snap
    var size: CGFloat = 44
    var body: some View {
        Button(intent: ToggleTimerIntent()) {
            Image(systemName: s.running ? "pause.fill" : "play.fill")
                .font(.system(size: size * 0.38, weight: .bold))
                .foregroundStyle(Ink.deep)
                .frame(width: size, height: size)
                .background(Circle().fill(s.isBreak ? Ink.sea : Ink.mint))
                .contentTransition(.symbolEffect(.replace))
        }
        .buttonStyle(.plain)
        .accessibilityLabel(s.running ? "Pausar" : "Iniciar")
    }
}

struct DayDots: View {
    let s: Snap
    var body: some View {
        HStack(spacing: 4) {
            ForEach(0..<max(1, min(s.goal, 14)), id: \.self) { i in
                Capsule().fill(i < s.poms ? Ink.mint : Color.white.opacity(0.18)).frame(height: 5)
            }
        }
    }
}

struct Glass: ViewModifier {
    let brk: Bool
    func body(content: Content) -> some View {
        content.containerBackground(for: .widget) {
            ZStack {
                // preto fosco, sem verde no fundo
                LinearGradient(colors: [Color(red: 0.085, green: 0.085, blue: 0.09), Color(red: 0.04, green: 0.04, blue: 0.045)],
                               startPoint: .topLeading, endPoint: .bottomTrailing)
            }
        }
    }
}

func modeLine(_ s: Snap, ended: Bool) -> String {
    if ended { return s.isBreak ? "Pausa concluída" : "Foco concluído" }
    return s.title + (s.running ? "" : " · pausado")
}

// MARK: - Widget do timer (tela inicial + tela bloqueada)

struct TimerWidgetView: View {
    @Environment(\.widgetFamily) var family
    let e: Entry

    var body: some View {
        let s = e.snap
        if !e.linked && family != .accessoryInline && family != .accessoryCircular && family != .accessoryRectangular {
            VStack(alignment: .leading, spacing: 6) {
                Image(systemName: "link").font(.system(size: 18, weight: .semibold)).foregroundStyle(Ink.mint)
                Text("Conectar o widget").font(Ink.pop(14)).foregroundStyle(.white)
                Text("No app: Mais › Conectar widgets. Depois toque e segure aqui › Editar widget e digite o código.")
                    .font(Ink.pop(11, .medium)).foregroundStyle(.white.opacity(0.65)).fixedSize(horizontal: false, vertical: true)
                Spacer(minLength: 0)
            }
            .frame(maxWidth: .infinity, alignment: .leading).padding(14)
            .modifier(Glass(brk: false))
        } else {
        switch family {
        case .accessoryCircular:
            ZStack {
                AccessoryWidgetBackground()
                if s.running && !s.up && !e.ended {
                    ProgressView(timerInterval: Date()...max(Date(), s.endDate), countsDown: true) { EmptyView() } currentValueLabel: {
                        Text(timerInterval: Date()...max(Date(), s.endDate), countsDown: true, showsHours: false).font(.system(size: 11, weight: .semibold)).monospacedDigit()
                    }.progressViewStyle(.circular)
                } else {
                    VStack(spacing: 0) {
                        Image(systemName: s.running ? "timer" : "pause.fill").font(.system(size: 11, weight: .bold))
                        TimeText(s: s, ended: e.ended).font(.system(size: 13, weight: .semibold))
                    }
                }
            }
            .widgetURL(URL(string: "capifoco://open/timer"))
            .containerBackground(for: .widget) { Color.clear }
        case .accessoryRectangular:
            VStack(alignment: .leading, spacing: 2) {
                Text(modeLine(s, ended: e.ended)).font(.system(size: 13, weight: .semibold)).widgetAccentable()
                TimeText(s: s, ended: e.ended).font(.system(size: 24, weight: .semibold))
                if !s.task.isEmpty { Text(s.task).font(.system(size: 12)).lineLimit(1).foregroundStyle(.secondary) }
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .widgetURL(URL(string: "capifoco://open/timer"))
            .containerBackground(for: .widget) { Color.clear }
        case .accessoryInline:
            HStack {
                Image(systemName: s.isBreak ? "cup.and.saucer.fill" : "timer")
                TimeText(s: s, ended: e.ended)
                Text(s.title)
            }
            .containerBackground(for: .widget) { Color.clear }
        case .systemSmall:
            small(s)
        case .systemLarge, .systemExtraLarge:
            large(s)
        default:
            medium(s)
        }
        }
    }

    func small(_ s: Snap) -> some View {
        ZStack {
            Dial(s: s, date: e.date, ended: e.ended, line: 8)
            VStack(spacing: 1) {
                Text(modeLine(s, ended: e.ended).uppercased()).font(Ink.pop(8, .semibold)).kerning(1).foregroundStyle(Ink.mint)
                    .lineLimit(1).minimumScaleFactor(0.7)
                TimeText(s: s, ended: e.ended).font(Ink.pop(26)).foregroundStyle(.white).lineLimit(1).minimumScaleFactor(0.5)
                    .multilineTextAlignment(.center).frame(maxWidth: 86)
                Text("\(s.poms)/\(s.goal)").font(Ink.pop(9, .medium)).foregroundStyle(.white.opacity(0.5))
            }
        }
        .padding(16)                       // o anel fica inteiro dentro do widget (sem cortar nas bordas)
        .widgetURL(URL(string: "capifoco://open/timer"))
        .modifier(Glass(brk: s.isBreak))
    }

    func header(_ s: Snap, big: Bool) -> some View {
        let note = s.task.isEmpty ? (s.isBreak ? "Respire, levante, beba água" : "Escolha uma tarefa no app") : s.task
        return HStack(alignment: .center, spacing: big ? 20 : 14) {
            Dial(s: s, date: e.date, ended: e.ended, line: big ? 11 : 9)
                .overlay(PlayButton(s: s, size: big ? 50 : 42))
                .frame(width: big ? 128 : 112, height: big ? 128 : 112)
            VStack(alignment: .leading, spacing: 3) {
                Text(modeLine(s, ended: e.ended).uppercased()).font(Ink.pop(11, .semibold)).kerning(1.6).foregroundStyle(Ink.mint)
                TimeText(s: s, ended: e.ended).font(Ink.pop(big ? 56 : 44)).foregroundStyle(.white).minimumScaleFactor(0.5).lineLimit(1)
                Text(note)
                    .font(Ink.pop(13, .medium)).foregroundStyle(.white.opacity(0.72)).lineLimit(2).fixedSize(horizontal: false, vertical: true)
            }
            Spacer(minLength: 0)
        }
    }

    func medium(_ s: Snap) -> some View {
        VStack(alignment: .leading, spacing: 10) {
            header(s, big: false)
            HStack(spacing: 8) {
                DayDots(s: s)
                Text("\(s.poms)/\(s.goal)").font(Ink.pop(11, .medium)).foregroundStyle(.white.opacity(0.6)).fixedSize()
            }
        }
        .padding(16)
        .widgetURL(URL(string: "capifoco://open/timer"))
        .modifier(Glass(brk: s.isBreak))
    }

    func large(_ s: Snap) -> some View {
        VStack(alignment: .leading, spacing: 14) {
            header(s, big: true)
            HStack(spacing: 8) {
                DayDots(s: s)
                Text("\(s.poms)/\(s.goal) focos · \(s.minutes / 60)h\(String(format: "%02d", s.minutes % 60))").font(Ink.pop(11, .medium))
                    .foregroundStyle(.white.opacity(0.6)).fixedSize()
            }
            Rectangle().fill(.white.opacity(0.1)).frame(height: 1)
            Text("A SEGUIR").font(Ink.pop(10, .semibold)).kerning(1.6).foregroundStyle(.white.opacity(0.5))
            VStack(alignment: .leading, spacing: 8) {
                ForEach(s.tasks.filter { !$0.cur }.prefix(family == .systemExtraLarge ? 7 : 4)) { t in
                    Link(destination: URL(string: "capifoco://open/tarefas")!) {
                        HStack(spacing: 10) {
                            Circle().strokeBorder(.white.opacity(0.35), lineWidth: 1.5).frame(width: 16, height: 16)
                            Text(t.title).font(Ink.pop(14, .medium)).foregroundStyle(.white.opacity(0.88)).lineLimit(1)
                            Spacer(minLength: 0)
                        }
                    }
                }
                if s.tasks.filter({ !$0.cur }).isEmpty {
                    Text("Nada na fila. Tudo feito por hoje?").font(Ink.pop(13, .medium)).foregroundStyle(.white.opacity(0.5))
                }
            }
            Spacer(minLength: 0)
        }
        .padding(18)
        .widgetURL(URL(string: "capifoco://open/timer"))
        .modifier(Glass(brk: s.isBreak))
    }
}

struct TimerWidget: Widget {
    var body: some WidgetConfiguration {
        AppIntentConfiguration(kind: "CapiTimer", intent: WidgetSetup.self, provider: Provider()) { e in
            TimerWidgetView(e: e)
        }
        .configurationDisplayName("Timer")
        .description("O tempo que falta, a tarefa e o play/pausa.")
        .supportedFamilies([.systemSmall, .systemMedium, .systemLarge, .systemExtraLarge,
                            .accessoryCircular, .accessoryRectangular, .accessoryInline])
        .contentMarginsDisabled()
    }
}

// MARK: - Atalhos rápidos (abrem o app direto na tela certa)

struct QuickView: View {
    let e: Entry
    var body: some View {
        let items: [(String, String, String)] = [("Foco", "timer", "timer"), ("Flow", "infinity", "flow"),
                                                 ("Tarefa", "plus", "nova"), ("Respirar", "wind", "respirar")]
        VStack(alignment: .leading, spacing: 10) {
            Text("CAPIFOCO").font(Ink.pop(10, .semibold)).kerning(1.6).foregroundStyle(Ink.mint)
            Grid(horizontalSpacing: 8, verticalSpacing: 8) {
                GridRow {
                    cell(items[0])
                    cell(items[1])
                }
                GridRow {
                    cell(items[2])
                    cell(items[3])
                }
            }
        }
        .padding(14)
        .modifier(Glass(brk: false))
    }
    func cell(_ it: (String, String, String)) -> some View {
        Link(destination: URL(string: "capifoco://open/\(it.2)")!) {
            VStack(spacing: 4) {
                Image(systemName: it.1).font(.system(size: 17, weight: .semibold)).foregroundStyle(Ink.mint)
                Text(it.0).font(Ink.pop(11, .medium)).foregroundStyle(.white.opacity(0.85))
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity)
            .background(RoundedRectangle(cornerRadius: 14, style: .continuous).fill(.white.opacity(0.08)))
        }
    }
}

struct QuickWidget: Widget {
    var body: some WidgetConfiguration {
        StaticConfiguration(kind: "CapiQuick", provider: QuickProvider()) { e in QuickView(e: e) }
            .configurationDisplayName("Atalhos")
            .description("Foco, Flow, nova tarefa e respiração com um toque.")
            .supportedFamilies([.systemSmall])
            .contentMarginsDisabled()
    }
}

// MARK: - Live Activity (timer fixo na tela bloqueada)

struct LiveView: View {
    let st: CapiActivity.ContentState
    var body: some View {
        let s = st.snap
        HStack(spacing: 16) {
            Dial(s: s, date: Date(), line: 7, ticks: false).frame(width: 54, height: 54)
                .overlay(Image(systemName: s.running ? (s.isBreak ? "cup.and.saucer.fill" : "timer") : "pause.fill")
                    .font(.system(size: 16, weight: .bold)).foregroundStyle(Ink.mint))
            VStack(alignment: .leading, spacing: 1) {
                Text(modeLine(s, ended: false).uppercased()).font(Ink.pop(11, .semibold)).kerning(1.4).foregroundStyle(Ink.mint)
                TimeText(s: s).font(Ink.pop(34)).foregroundStyle(.white)
                if !s.task.isEmpty { Text(s.task).font(Ink.pop(13, .medium)).foregroundStyle(.white.opacity(0.7)).lineLimit(1) }
            }
            Spacer(minLength: 0)
            PlayButton(s: s, size: 46)
        }
        .padding(.horizontal, 18).padding(.vertical, 14)
        .activityBackgroundTint(Color(red: 0.05, green: 0.05, blue: 0.055).opacity(0.94))
        .activitySystemActionForegroundColor(Ink.mint)
    }
}

struct TimerLive: Widget {
    var body: some WidgetConfiguration {
        ActivityConfiguration(for: CapiActivity.self) { ctx in
            LiveView(st: ctx.state)
        } dynamicIsland: { ctx in
            let s = ctx.state.snap
            return DynamicIsland {
                DynamicIslandExpandedRegion(.leading) { Image(systemName: "timer").foregroundStyle(Ink.mint) }
                DynamicIslandExpandedRegion(.trailing) { PlayButton(s: s, size: 36) }
                DynamicIslandExpandedRegion(.center) { TimeText(s: s).font(Ink.pop(28)) }
                DynamicIslandExpandedRegion(.bottom) { Text(s.task).font(Ink.pop(12, .medium)).lineLimit(1) }
            } compactLeading: {
                Image(systemName: "timer").foregroundStyle(Ink.mint)
            } compactTrailing: {
                TimeText(s: s).frame(width: 46).font(.system(size: 13, weight: .semibold))
            } minimal: {
                Image(systemName: "timer").foregroundStyle(Ink.mint)
            }
            .widgetURL(URL(string: "capifoco://open/timer"))
        }
    }
}

@main
struct CapiWidgets: WidgetBundle {
    var body: some Widget {
        TimerWidget()
        QuickWidget()
        TimerLive()
    }
}
