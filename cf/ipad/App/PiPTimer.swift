import AVFoundation
import AVKit
import CoreText
import UIKit

/// Timer flutuante (imagem dentro da imagem): um "vídeo" desenhado a cada segundo com o tempo,
/// o anel e a tarefa. O botão de play/pausa da janelinha pausa e continua o timer de verdade.
/// Abre sozinho quando você sai do app com o timer rodando.
@MainActor
final class PiPTimer: NSObject, AVPictureInPictureControllerDelegate, AVPictureInPictureSampleBufferPlaybackDelegate {
    static let shared = PiPTimer()

    private let layerView = PiPLayerView()
    private var controller: AVPictureInPictureController?
    private var ticker: Timer?
    private var snap = Store.load()
    private var format: CMVideoFormatDescription?
    private var pool: CVPixelBufferPool?
    private let size = CGSize(width: 720, height: 405)   // 16:9
    private(set) var isActive = false
    /// cópia para o sistema ler fora da fila principal
    nonisolated(unsafe) private var pausedFlag = true

    func attach(to view: UIView) {
        guard AVPictureInPictureController.isPictureInPictureSupported() else { return }
        // a camada precisa estar na tela (pequenina, num canto) para o sistema aceitar
        layerView.frame = CGRect(x: 0, y: 0, width: 2, height: 2)
        layerView.isUserInteractionEnabled = false
        layerView.alpha = 0.02
        view.addSubview(layerView)
        layerView.displayLayer.videoGravity = .resizeAspect
        pausedFlag = !snap.running

        try? AVAudioSession.sharedInstance().setCategory(.playback, mode: .default, options: [.mixWithOthers])
        try? AVAudioSession.sharedInstance().setActive(true)

        let src = AVPictureInPictureController.ContentSource(sampleBufferDisplayLayer: layerView.displayLayer, playbackDelegate: self)
        let c = AVPictureInPictureController(contentSource: src)
        c.delegate = self
        c.requiresLinearPlayback = true
        c.canStartPictureInPictureAutomaticallyFromInline = snap.running
        controller = c
        render()
        startTicker()
        NotificationCenter.default.addObserver(forName: UIApplication.didEnterBackgroundNotification, object: nil, queue: .main) { _ in
            Task { @MainActor in PiPTimer.shared.enteredBackground() }
        }
        NotificationCenter.default.addObserver(forName: UIApplication.willEnterForegroundNotification, object: nil, queue: .main) { _ in
            Task { @MainActor in PiPTimer.shared.startTicker() }
        }
    }

    func update(_ s: Snap) {
        let runChanged = s.running != snap.running
        snap = s
        pausedFlag = !s.running
        controller?.canStartPictureInPictureAutomaticallyFromInline = s.running
        if runChanged { controller?.invalidatePlaybackState() }
        render()
    }

    func toggle() {
        guard let c = controller else { return }
        if c.isPictureInPictureActive { c.stopPictureInPicture() } else { render(); c.startPictureInPicture() }
    }

    private func startTicker() {
        ticker?.invalidate()
        ticker = Timer.scheduledTimer(withTimeInterval: 0.5, repeats: true) { _ in
            Task { @MainActor in PiPTimer.shared.render() }
        }
    }
    private func enteredBackground() {
        // sem a janelinha, não precisa desenhar com o app fechado
        if !isActive { ticker?.invalidate(); ticker = nil }
    }

    // MARK: desenho

    private var lastKey = ""
    func render() {
        let v = snap.value()
        let key = "\(Int(v.rounded(.up)))|\(snap.running)|\(snap.mode)|\(snap.task)|\(snap.up)"
        guard key != lastKey || layerView.displayLayer.status == .failed else { return }
        lastKey = key
        guard let img = PiPArt.draw(snap, size: size), let buf = sampleBuffer(from: img) else { return }
        let dl = layerView.displayLayer
        if dl.status == .failed { dl.flush() }
        dl.enqueue(buf)
    }

    private func sampleBuffer(from img: CGImage) -> CMSampleBuffer? {
        if pool == nil {
            let attrs: [String: Any] = [kCVPixelBufferPixelFormatTypeKey as String: kCVPixelFormatType_32BGRA,
                                        kCVPixelBufferWidthKey as String: Int(size.width), kCVPixelBufferHeightKey as String: Int(size.height),
                                        kCVPixelBufferIOSurfacePropertiesKey as String: [String: Any]()]
            CVPixelBufferPoolCreate(nil, nil, attrs as CFDictionary, &pool)
        }
        guard let pool else { return nil }
        var pb: CVPixelBuffer?
        CVPixelBufferPoolCreatePixelBuffer(nil, pool, &pb)
        guard let pb else { return nil }
        CVPixelBufferLockBaseAddress(pb, [])
        if let ctx = CGContext(data: CVPixelBufferGetBaseAddress(pb), width: Int(size.width), height: Int(size.height), bitsPerComponent: 8,
                               bytesPerRow: CVPixelBufferGetBytesPerRow(pb), space: CGColorSpaceCreateDeviceRGB(),
                               bitmapInfo: CGImageAlphaInfo.premultipliedFirst.rawValue | CGBitmapInfo.byteOrder32Little.rawValue) {
            ctx.draw(img, in: CGRect(origin: .zero, size: size))
        }
        CVPixelBufferUnlockBaseAddress(pb, [])
        if format == nil { CMVideoFormatDescriptionCreateForImageBuffer(allocator: nil, imageBuffer: pb, formatDescriptionOut: &format) }
        guard let format else { return nil }
        let now = CMClockGetTime(CMClockGetHostTimeClock())
        var timing = CMSampleTimingInfo(duration: CMTime(value: 1, timescale: 2), presentationTimeStamp: now, decodeTimeStamp: .invalid)
        var sb: CMSampleBuffer?
        CMSampleBufferCreateReadyWithImageBuffer(allocator: nil, imageBuffer: pb, formatDescription: format, sampleTiming: &timing, sampleBufferOut: &sb)
        if let sb, let arr = CMSampleBufferGetSampleAttachmentsArray(sb, createIfNecessary: true), CFArrayGetCount(arr) > 0 {
            let dict = unsafeBitCast(CFArrayGetValueAtIndex(arr, 0), to: CFMutableDictionary.self)
            CFDictionarySetValue(dict, Unmanaged.passUnretained(kCMSampleAttachmentKey_DisplayImmediately).toOpaque(),
                                 Unmanaged.passUnretained(kCFBooleanTrue).toOpaque())
        }
        return sb
    }

    // MARK: AVPictureInPictureSampleBufferPlaybackDelegate

    nonisolated func pictureInPictureController(_ c: AVPictureInPictureController, setPlaying playing: Bool) {
        Task { @MainActor in
            if playing != PiPTimer.shared.snap.running { Hub.shared.playPauseFromPiP() }
        }
    }
    nonisolated func pictureInPictureControllerTimeRangeForPlayback(_ c: AVPictureInPictureController) -> CMTimeRange {
        CMTimeRange(start: .negativeInfinity, duration: .positiveInfinity)   // "ao vivo": sem barra de progresso
    }
    nonisolated func pictureInPictureControllerIsPlaybackPaused(_ c: AVPictureInPictureController) -> Bool {
        pausedFlag
    }
    nonisolated func pictureInPictureController(_ c: AVPictureInPictureController, didTransitionToRenderSize s: CMVideoDimensions) {}
    nonisolated func pictureInPictureController(_ c: AVPictureInPictureController, skipByInterval i: CMTime) async {}

    // MARK: AVPictureInPictureControllerDelegate

    nonisolated func pictureInPictureControllerDidStartPictureInPicture(_ c: AVPictureInPictureController) {
        Task { @MainActor in PiPTimer.shared.isActive = true; PiPTimer.shared.startTicker(); Hub.shared.web?.run("window.__capiPip&&window.__capiPip(true)") }
    }
    nonisolated func pictureInPictureControllerDidStopPictureInPicture(_ c: AVPictureInPictureController) {
        Task { @MainActor in PiPTimer.shared.isActive = false; Hub.shared.web?.run("window.__capiPip&&window.__capiPip(false)") }
    }
    nonisolated func pictureInPictureController(_ c: AVPictureInPictureController, restoreUserInterfaceForPictureInPictureStopWithCompletionHandler done: @escaping (Bool) -> Void) {
        done(true)
    }
}

final class PiPLayerView: UIView {
    override class var layerClass: AnyClass { AVSampleBufferDisplayLayer.self }
    var displayLayer: AVSampleBufferDisplayLayer { layer as! AVSampleBufferDisplayLayer }
}

/// a arte da janelinha: fundo verde-escuro profundo, anel de relógio que abre conforme o tempo passa
enum PiPArt {
    /// Poppins com algarismos de largura fixa (o tempo não "dança")
    static func font(_ name: String, _ size: CGFloat, _ w: UIFont.Weight) -> UIFont {
        guard let f = UIFont(name: name, size: size) else { return .monospacedDigitSystemFont(ofSize: size, weight: w) }
        let d = f.fontDescriptor.addingAttributes([.featureSettings: [[UIFontDescriptor.FeatureKey.type: kNumberSpacingType,
                                                                       UIFontDescriptor.FeatureKey.selector: kMonospacedNumbersSelector]]])
        return UIFont(descriptor: d, size: size)
    }

    static func draw(_ s: Snap, size: CGSize) -> CGImage? {
        let f = UIGraphicsImageRendererFormat()
        f.scale = 1; f.opaque = true
        let img = UIGraphicsImageRenderer(size: size, format: f).image { r in
            let c = r.cgContext
            let brk = s.isBreak
            // fundo: verde profundo (foco) ou verde-água mais leve (pausa)
            // fundo preto fosco, sem verde (o verde fica só no anel)
            let top = UIColor(red: 0.085, green: 0.085, blue: 0.09, alpha: 1)
            let bot = UIColor(red: 0.04, green: 0.04, blue: 0.045, alpha: 1)
            let g = CGGradient(colorsSpace: CGColorSpaceCreateDeviceRGB(), colors: [top.cgColor, bot.cgColor] as CFArray, locations: [0, 1])!
            c.drawLinearGradient(g, start: .zero, end: CGPoint(x: size.width * 0.4, y: size.height), options: [])
            let cx = size.height * 0.5 + 28, cy = size.height * 0.5

            // anel
            let R = size.height * 0.36, lw: CGFloat = 16
            c.setLineCap(.round)
            c.setLineWidth(lw)
            c.setStrokeColor(UIColor(white: 1, alpha: 0.10).cgColor)
            c.addArc(center: CGPoint(x: cx, y: cy), radius: R, startAngle: 0, endAngle: .pi * 2, clockwise: false)
            c.strokePath()
            let frac = s.up ? (s.value().truncatingRemainder(dividingBy: 3600) / 3600) : s.fraction()
            if frac > 0.002 {
                let acc = brk ? UIColor(red: 0.55, green: 0.92, blue: 0.82, alpha: 1) : UIColor(red: 0.32, green: 0.86, blue: 0.6, alpha: 1)
                c.setStrokeColor(acc.cgColor)
                let start = -CGFloat.pi / 2
                c.addArc(center: CGPoint(x: cx, y: cy), radius: R, startAngle: start, endAngle: start + CGFloat(frac) * .pi * 2, clockwise: false)
                c.strokePath()
            }
            // 12 marcas de relógio
            c.setLineWidth(3)
            for i in 0..<12 {
                let a = CGFloat(i) / 12 * .pi * 2
                let r1 = R - lw - 10, r2 = R - lw - (i % 3 == 0 ? 24 : 16)
                c.setStrokeColor(UIColor(white: 1, alpha: i % 3 == 0 ? 0.45 : 0.2).cgColor)
                c.move(to: CGPoint(x: cx + cos(a) * r1, y: cy + sin(a) * r1))
                c.addLine(to: CGPoint(x: cx + cos(a) * r2, y: cy + sin(a) * r2))
                c.strokePath()
            }
            // ícone de estado no centro do anel
            let st = s.running ? (brk ? "☕︎" : "●") : "❚❚"
            let stA: [NSAttributedString.Key: Any] = [.font: font("Poppins-SemiBold", 30, .semibold), .foregroundColor: UIColor(white: 1, alpha: 0.85)]
            let stS = (st as NSString).size(withAttributes: stA)
            (st as NSString).draw(at: CGPoint(x: cx - stS.width / 2, y: cy - stS.height / 2), withAttributes: stA)

            // textos à direita
            let x0 = cx + R + 44
            let w = size.width - x0 - 30
            let label = (s.title + (s.running ? "" : " · pausado")).uppercased()
            let la: [NSAttributedString.Key: Any] = [.font: font("Poppins-SemiBold", 24, .semibold), .foregroundColor: UIColor(red: 0.6, green: 0.9, blue: 0.75, alpha: 1), .kern: 3]
            (label as NSString).draw(at: CGPoint(x: x0, y: 70), withAttributes: la)

            let time = Snap.clock(s.value())
            var ts: CGFloat = 150
            var ta: [NSAttributedString.Key: Any] = [.font: font("Poppins-SemiBold", ts, .semibold), .foregroundColor: UIColor.white, .kern: -4]
            while (time as NSString).size(withAttributes: ta).width > w && ts > 60 { ts -= 6; ta[.font] = font("Poppins-SemiBold", ts, .semibold) }
            (time as NSString).draw(at: CGPoint(x: x0 - 4, y: 100), withAttributes: ta)

            let sub = s.task.isEmpty ? (brk ? "Respire, levante, beba água" : "Sem tarefa escolhida") : s.task
            let p = NSMutableParagraphStyle(); p.lineBreakMode = .byWordWrapping; p.lineSpacing = 2
            let sa: [NSAttributedString.Key: Any] = [.font: font("Poppins-Medium", 26, .medium), .foregroundColor: UIColor(white: 1, alpha: 0.72), .paragraphStyle: p]
            (sub as NSString).draw(with: CGRect(x: x0, y: 100 + ts * 1.12, width: w, height: 72), options: [.usesLineFragmentOrigin, .truncatesLastVisibleLine], attributes: sa, context: nil)
        }
        return img.cgImage
    }
}
