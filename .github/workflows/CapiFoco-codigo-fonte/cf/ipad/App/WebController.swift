import SwiftUI
import UIKit
import WebKit
import WidgetKit

struct WebScreen: UIViewControllerRepresentable {
    func makeUIViewController(context: Context) -> WebController { WebController() }
    func updateUIViewController(_ vc: WebController, context: Context) {}
}

/// O CapiFoco (o mesmo site do PC) rodando dentro do app, aberto do próprio iPad — na hora e até sem internet.
final class WebController: UIViewController, WKNavigationDelegate, WKUIDelegate, WKScriptMessageHandlerWithReply {
    private(set) var webView: WKWebView!
    private(set) var loaded = false
    private let bg = UIColor(red: 0.925, green: 0.953, blue: 0.941, alpha: 1)

    override func viewDidLoad() {
        super.viewDidLoad()
        view.backgroundColor = bg

        let cfg = WKWebViewConfiguration()
        cfg.setURLSchemeHandler(SiteScheme(), forURLScheme: Site.scheme)
        cfg.allowsInlineMediaPlayback = true
        cfg.mediaTypesRequiringUserActionForPlayback = []
        cfg.websiteDataStore = .default()
        cfg.preferences.isElementFullscreenEnabled = true
        cfg.applicationNameForUserAgent = "Mobile/15E148 CapiFocoIOS/1"
        let ucc = cfg.userContentController
        ucc.addScriptMessageHandler(self, contentWorld: .page, name: "capi")
        ucc.addUserScript(WKUserScript(source: Self.bridgeJS, injectionTime: .atDocumentStart, forMainFrameOnly: true))

        webView = WKWebView(frame: view.bounds, configuration: cfg)
        webView.autoresizingMask = [.flexibleWidth, .flexibleHeight]
        webView.isOpaque = false
        webView.backgroundColor = bg
        webView.scrollView.backgroundColor = bg
        webView.scrollView.contentInsetAdjustmentBehavior = .never   // o site cuida das margens (env(safe-area-inset-*))
        webView.scrollView.bounces = false
        webView.allowsBackForwardNavigationGestures = false
        webView.navigationDelegate = self
        webView.uiDelegate = self
        #if DEBUG
        if #available(iOS 16.4, *) { webView.isInspectable = true }
        #endif
        view.addSubview(webView)

        PiPTimer.shared.attach(to: view)
        Hub.shared.web = self
        webView.load(URLRequest(url: Site.home))

        // site novo publicado no Cloudflare: baixa em segundo plano e recarrega (se o timer não estiver rodando)
        Task.detached(priority: .utility) {
            if await Site.update() {
                await MainActor.run {
                    if !Hub.shared.snap.running { self.webView.reload() }
                }
            }
        }
    }

    override var prefersHomeIndicatorAutoHidden: Bool { true }
    override var preferredScreenEdgesDeferringSystemGestures: UIRectEdge { .bottom }

    func run(_ js: String) {
        guard webView != nil else { return }
        webView.evaluateJavaScript(js, completionHandler: nil)
    }

    // MARK: navegação

    func webView(_ w: WKWebView, didFinish n: WKNavigation!) {
        loaded = true
        DispatchQueue.main.asyncAfter(deadline: .now() + 1.2) { Hub.shared.flushCommands() }
    }
    func webView(_ w: WKWebView, didStartProvisionalNavigation n: WKNavigation!) { loaded = false }

    func webView(_ w: WKWebView, decidePolicyFor a: WKNavigationAction) async -> WKNavigationActionPolicy {
        guard let u = a.request.url else { return .cancel }
        if u.scheme == Site.scheme || u.scheme == "about" || u.scheme == "blob" || u.scheme == "data" { return .allow }
        // links de fora (e-mail, sites) abrem fora do app
        if a.navigationType == .linkActivated || a.targetFrame == nil {
            _ = await UIApplication.shared.open(u)
            return .cancel
        }
        return .allow
    }

    /// window.open / target=_blank → Safari
    func webView(_ w: WKWebView, createWebViewWith c: WKWebViewConfiguration, for a: WKNavigationAction, windowFeatures f: WKWindowFeatures) -> WKWebView? {
        if let u = a.request.url { UIApplication.shared.open(u) }
        return nil
    }

    func webViewWebContentProcessDidTerminate(_ w: WKWebView) { w.reload() }

    // alert / confirm / prompt do site
    func webView(_ w: WKWebView, runJavaScriptAlertPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo) async {
        await withCheckedContinuation { (c: CheckedContinuation<Void, Never>) in
            let a = UIAlertController(title: nil, message: m, preferredStyle: .alert)
            a.addAction(UIAlertAction(title: "OK", style: .default) { _ in c.resume() })
            present(a, animated: true)
        }
    }
    func webView(_ w: WKWebView, runJavaScriptConfirmPanelWithMessage m: String, initiatedByFrame f: WKFrameInfo) async -> Bool {
        await withCheckedContinuation { (c: CheckedContinuation<Bool, Never>) in
            let a = UIAlertController(title: nil, message: m, preferredStyle: .alert)
            a.addAction(UIAlertAction(title: "Cancelar", style: .cancel) { _ in c.resume(returning: false) })
            a.addAction(UIAlertAction(title: "OK", style: .default) { _ in c.resume(returning: true) })
            present(a, animated: true)
        }
    }
    func webView(_ w: WKWebView, runJavaScriptTextInputPanelWithPrompt p: String, defaultText d: String?, initiatedByFrame f: WKFrameInfo) async -> String? {
        await withCheckedContinuation { (c: CheckedContinuation<String?, Never>) in
            let a = UIAlertController(title: nil, message: p, preferredStyle: .alert)
            a.addTextField { $0.text = d }
            a.addAction(UIAlertAction(title: "Cancelar", style: .cancel) { _ in c.resume(returning: nil) })
            a.addAction(UIAlertAction(title: "OK", style: .default) { _ in c.resume(returning: a.textFields?.first?.text) })
            present(a, animated: true)
        }
    }

    // MARK: ponte com o site (window.CapiIOS)

    func userContentController(_ ucc: WKUserContentController, didReceive m: WKScriptMessage) async -> (Any?, String?) {
        guard let d = m.body as? [String: Any], let fn = d["fn"] as? String else { return (nil, nil) }
        switch fn {
        case "update":
            if let j = d["data"] as? String { Hub.shared.fromWeb(j) }
            return (true, nil)
        case "keepScreen":
            UIApplication.shared.isIdleTimerDisabled = (d["on"] as? Bool) ?? false
            return (true, nil)
        case "pip":
            PiPTimer.shared.toggle()
            return (true, nil)
        case "hasToken":
            return (Token.load() != nil, nil)
        case "setToken":
            if let t = d["token"] as? String, t.count >= 16 { Token.save(t); WidgetCenter.shared.reloadAllTimelines() }
            return (true, nil)
        case "pipState":
            return (PiPTimer.shared.isActive, nil)
        case "saveBackup":
            return (Backup.save(name: d["name"] as? String ?? "", text: d["text"] as? String ?? ""), nil)
        case "haptic":
            UIImpactFeedbackGenerator(style: (d["kind"] as? String) == "done" ? .medium : .light).impactOccurred()
            return (true, nil)
        case "share":
            if let t = d["text"] as? String {
                let a = UIActivityViewController(activityItems: [t], applicationActivities: nil)
                a.popoverPresentationController?.sourceView = view
                a.popoverPresentationController?.sourceRect = CGRect(x: view.bounds.midX, y: 40, width: 1, height: 1)
                present(a, animated: true)
            }
            return (true, nil)
        default:
            return (nil, "desconhecido")
        }
    }

    static let bridgeJS = """
    (function(){
      var h=function(o){try{return window.webkit.messageHandlers.capi.postMessage(o)}catch(e){return Promise.resolve(null)}};
      window.CapiIOS={
        isIOS:true,
        update:function(j){h({fn:'update',data:j})},
        keepScreen:function(on){h({fn:'keepScreen',on:!!on})},
        pip:function(){return h({fn:'pip'})},
        pipState:function(){return h({fn:'pipState'})},
        saveBackup:function(n,t){return h({fn:'saveBackup',name:n,text:t})},
        haptic:function(k){h({fn:'haptic',kind:k||'tick'})},
        share:function(t){h({fn:'share',text:t})},
        hasToken:function(){return h({fn:'hasToken'})},
        setToken:function(t){return h({fn:'setToken',token:t})}
      };
      document.documentElement.classList.add('ios-app');
    })();
    """
}

/// cópia semanal de segurança: aparece em Arquivos › No meu iPad › CapiFoco
enum Backup {
    static func save(name: String, text: String) -> String {
        guard name.range(of: #"^capifoco-backup-[\d-]+\.json$"#, options: .regularExpression) != nil else { return "" }
        let dir = FileManager.default.urls(for: .documentDirectory, in: .userDomainMask)[0].appendingPathComponent("Backups", isDirectory: true)
        do {
            try FileManager.default.createDirectory(at: dir, withIntermediateDirectories: true)
            try text.data(using: .utf8)?.write(to: dir.appendingPathComponent(name), options: .atomic)
            return "Arquivos › No meu iPad › CapiFoco › Backups"
        } catch { return "" }
    }
}
