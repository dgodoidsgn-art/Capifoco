import Foundation
import WebKit
import CryptoKit

/// O site vem dentro do app (pasta "web") e a versão mais nova do Cloudflare fica em Application Support/site.
enum Site {
    static let scheme = "capiapp"
    static let home = URL(string: "capiapp://app/index.html")!
    static let remote = URL(string: "https://capifoco.pages.dev/")!

    static var bundled: URL { Bundle.main.url(forResource: "web", withExtension: nil)! }
    static var downloaded: URL {
        FileManager.default.urls(for: .applicationSupportDirectory, in: .userDomainMask)[0].appendingPathComponent("site", isDirectory: true)
    }

    private static func manifest(at dir: URL) -> [String: Any]? {
        guard let d = try? Data(contentsOf: dir.appendingPathComponent("files.json")) else { return nil }
        return try? JSONSerialization.jsonObject(with: d) as? [String: Any]
    }
    private static func build(_ m: [String: Any]?) -> Int64 {
        if let b = m?["b"] as? Int64 { return b }
        if let b = m?["b"] as? Double { return Int64(b) }
        if let b = m?["b"] as? Int { return Int64(b) }
        return 0
    }

    /// pasta servida: a baixada só vale se for mais nova que a que veio no app
    static var root: URL = {
        let fm = FileManager.default
        if fm.fileExists(atPath: downloaded.appendingPathComponent("index.html").path),
           build(manifest(at: downloaded)) > build(manifest(at: bundled)) { return downloaded }
        try? fm.removeItem(at: downloaded)
        return bundled
    }()

    static let mime: [String: String] = [
        "html": "text/html", "js": "text/javascript", "css": "text/css", "json": "application/json", "svg": "image/svg+xml",
        "png": "image/png", "jpg": "image/jpeg", "ico": "image/x-icon", "woff2": "font/woff2", "txt": "text/plain",
        "webmanifest": "application/manifest+json", "mp3": "audio/mpeg", "wav": "audio/wav"
    ]

    static func file(for url: URL) -> URL? {
        var p = url.path
        if p.isEmpty || p.hasSuffix("/") { p += "index.html" }
        p = String(p.drop(while: { $0 == "/" }))
        guard !p.contains("..") else { return nil }
        let f = root.appendingPathComponent(p)
        return FileManager.default.fileExists(atPath: f.path) ? f : nil
    }

    private static func get(_ url: URL) async -> Data? {
        var r = URLRequest(url: url, cachePolicy: .reloadIgnoringLocalAndRemoteCacheData, timeoutInterval: 15)
        r.httpMethod = "GET"
        guard let res = try? await URLSession.shared.data(for: r), (res.1 as? HTTPURLResponse)?.statusCode == 200 else { return nil }
        return res.0
    }
    private static func sha1(_ d: Data) -> String { Insecure.SHA1.hash(data: d).map { String(format: "%02x", $0) }.joined() }

    /// baixa só o que mudou e troca tudo de uma vez quando terminar. Vale na próxima abertura (ou recarregando).
    static func update() async -> Bool {
        let t = Int64(Date().timeIntervalSince1970 * 1000)
        guard let raw = await get(remote.appendingPathComponent("files.json").appending(queryItems: [URLQueryItem(name: "t", value: "\(t)")])),
              let man = try? JSONSerialization.jsonObject(with: raw) as? [String: Any],
              let files = man["files"] as? [String: String] else { return false }
        let cur = manifest(at: root)
        guard build(man) > build(cur) else { return false }
        let curFiles = (cur?["files"] as? [String: String]) ?? [:]
        let fm = FileManager.default
        let tmp = downloaded.deletingLastPathComponent().appendingPathComponent("site.new", isDirectory: true)
        try? fm.removeItem(at: tmp)
        do {
            try fm.createDirectory(at: tmp, withIntermediateDirectories: true)
            for (p, h) in files {
                guard !p.contains("..") else { continue }
                var data: Data?
                if curFiles[p] == h { data = try? Data(contentsOf: root.appendingPathComponent(p)) }
                if data == nil || sha1(data!) != h {
                    data = await get(remote.appendingPathComponent(p).appending(queryItems: [URLQueryItem(name: "v", value: h)]))
                }
                guard let d = data, sha1(d) == h else { try? fm.removeItem(at: tmp); return false }
                let dst = tmp.appendingPathComponent(p)
                try fm.createDirectory(at: dst.deletingLastPathComponent(), withIntermediateDirectories: true)
                try d.write(to: dst)
            }
            try raw.write(to: tmp.appendingPathComponent("files.json"))
            try? fm.removeItem(at: downloaded)
            try fm.moveItem(at: tmp, to: downloaded)
            root = downloaded
            return true
        } catch {
            try? fm.removeItem(at: tmp)
            return false
        }
    }
}

/// serve capiapp://app/... a partir dos arquivos locais
final class SiteScheme: NSObject, WKURLSchemeHandler {
    func webView(_ w: WKWebView, start task: WKURLSchemeTask) {
        guard let url = task.request.url, let f = Site.file(for: url), let data = try? Data(contentsOf: f) else {
            let r = HTTPURLResponse(url: task.request.url ?? Site.home, statusCode: 404, httpVersion: "HTTP/1.1", headerFields: ["Content-Type": "text/plain"])!
            task.didReceive(r); task.didReceive(Data()); task.didFinish(); return
        }
        let ext = f.pathExtension.lowercased()
        var type = Site.mime[ext] ?? "application/octet-stream"
        if type.hasPrefix("text") || ext == "json" || ext == "svg" { type += "; charset=utf-8" }
        let r = HTTPURLResponse(url: url, statusCode: 200, httpVersion: "HTTP/1.1",
                                headerFields: ["Content-Type": type, "Content-Length": "\(data.count)", "Cache-Control": "no-cache",
                                               "Access-Control-Allow-Origin": "*"])!
        task.didReceive(r)
        task.didReceive(data)
        task.didFinish()
    }
    func webView(_ w: WKWebView, stop task: WKURLSchemeTask) {}
}
