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
    private let size = CGSize(width: 600, height: 200)   // janelinha 3:1, baixa e larga: só o tempo (o iPad decide o tamanho pela proporção)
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
        // janelinha limpa, só com o tempo: esconde os botões de vídeo (play, ±10 s) que o iPad desenha por cima.
        // (ajuste interno do iPad; como o app não vai para a App Store, pode ser usado)
        // 1 = sem play/pausa, sem ±10 s e sem barra; sobra só o X e o "voltar ao app" quando você toca nela (igual ao TickTick)
        if c.responds(to: NSSelectorFromString("setControlsStyle:")) || c.responds(to: NSSelectorFromString("controlsStyle")) {
            c.setValue(1, forKey: "controlsStyle")
        }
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

/// a arte da janelinha: só o tempo, grande e limpo, sobre preto fosco.
/// Um pontinho diz o estado (verde = foco, verde-água = pausa, cinza = pausado) e uma linha fina embaixo mostra o quanto falta.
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
            // preto fosco do app novo; verde no foco, azul na pausa
            UIColor(red: 0.043, green: 0.043, blue: 0.047, alpha: 1).setFill()
            c.fill(CGRect(origin: .zero, size: size))

            let acc = s.isBreak ? UIColor(red: 0.616, green: 0.733, blue: 1.0, alpha: 1) : UIColor(red: 0.243, green: 0.835, blue: 0.596, alpha: 1)
            let dim = UIColor(white: 1, alpha: 0.28)

            // o tempo
            let time = Snap.clock(s.value())
            var ts = size.height * 0.66
            var ta: [NSAttributedString.Key: Any] = [.font: font("Poppins-SemiBold", ts, .semibold),
                                                      .foregroundColor: UIColor(white: 1, alpha: s.running ? 1 : 0.55), .kern: -2]
            let maxW = size.width - 90
            while (time as NSString).size(withAttributes: ta).width > maxW && ts > 40 { ts -= 4; ta[.font] = font("Poppins-SemiBold", ts, .semibold) }
            let tsz = (time as NSString).size(withAttributes: ta)
            let dot: CGFloat = 22, gap: CGFloat = 18
            let total = dot + gap + tsz.width
            let x0 = (size.width - total) / 2
            let ty = (size.height - tsz.height) / 2 - 6
            (time as NSString).draw(at: CGPoint(x: x0 + dot + gap, y: ty), withAttributes: ta)

            // pontinho de estado
            (s.running ? acc : dim).setFill()
            c.fillEllipse(in: CGRect(x: x0, y: size.height / 2 - dot / 2 - 4, width: dot, height: dot))

            // linha fina do quanto falta (cheia no começo, esvazia até o fim)
            let lw: CGFloat = 6, pad: CGFloat = 34, y = size.height - 18
            c.setLineCap(.round); c.setLineWidth(lw)
            c.setStrokeColor(UIColor(white: 1, alpha: 0.10).cgColor)
            c.move(to: CGPoint(x: pad, y: y)); c.addLine(to: CGPoint(x: size.width - pad, y: y)); c.strokePath()
            let frac = s.up ? 1 : s.fraction()
            if frac > 0.003 {
                c.setStrokeColor((s.running ? acc : dim).cgColor)
                c.move(to: CGPoint(x: pad, y: y)); c.addLine(to: CGPoint(x: pad + (size.width - 2 * pad) * CGFloat(frac), y: y)); c.strokePath()
            }
        }
        return img.cgImage
    }
}
