import Foundation
import Security

/// Fala direto com o banco do CapiFoco (as mesmas funções que o app do Garmin usa).
/// Assim os widgets funcionam mesmo quando o instalador (Sideloadly) não libera a pasta compartilhada
/// entre o app e o widget — e o widget também mostra o timer que você iniciou no PC.
enum Server {
    static let base = URL(string: "https://xargqlgqzoisfbqychmt.supabase.co/rest/v1/rpc/")!
    static let key = "sb_publishable_BTbPBF1vEaUQs9t6s1kw4w_gdwB_DXE"
    static var tz: Int { TimeZone.current.secondsFromGMT() }

    static func rpc(_ fn: String, _ body: [String: Any]) async -> Any? {
        var r = URLRequest(url: base.appendingPathComponent(fn), cachePolicy: .reloadIgnoringLocalCacheData, timeoutInterval: 12)
        r.httpMethod = "POST"
        r.setValue("application/json", forHTTPHeaderField: "Content-Type")
        r.setValue(key, forHTTPHeaderField: "apikey")
        r.httpBody = try? JSONSerialization.data(withJSONObject: body)
        guard let res = try? await URLSession.shared.data(for: r),
              let code = (res.1 as? HTTPURLResponse)?.statusCode, (200..<300).contains(code) else { return nil }
        return try? JSONSerialization.jsonObject(with: res.0, options: [.fragmentsAllowed])
    }

    /// troca um código de 6 dígitos (gerado no app) por uma chave própria
    static func pair(code: String) async -> String? {
        let c = code.filter(\.isNumber)
        guard c.count == 6, let d = await rpc("garmin_pair", ["p_code": c]) as? [String: Any] else { return nil }
        return d["token"] as? String
    }

    /// estado atual do timer no servidor
    static func state() async -> Snap? {
        guard let tk = Token.load(), let d = await rpc("garmin_state", ["p_token": tk, "p_tz": tz]) as? [String: Any] else { return nil }
        return Snap.fromServer(d)
    }

    /// iniciar ou pausar, valendo a partir do instante `at` (ms)
    @discardableResult
    static func act(_ action: String, at: Double = Date().timeIntervalSince1970 * 1000) async -> Snap? {
        guard let tk = Token.load(),
              let d = await rpc("garmin_act", ["p_token": tk, "p_tz": tz, "p_act": action, "p_arg": String(Int64(at))]) as? [String: Any] else { return nil }
        return Snap.fromServer(d)
    }
}

/// a chave do aparelho: guardada no próprio app (e no próprio widget) e, quando o iPad deixa,
/// também num chaveiro compartilhado entre os dois
enum Token {
    private static let k = "capifoco.token"
    private static let service = "app.capifoco.token"

    static func load() -> String? {
        if let t = UserDefaults.standard.string(forKey: k), !t.isEmpty { return t }
        if let t = AppGroup.id.flatMap({ UserDefaults(suiteName: $0) })?.string(forKey: k), !t.isEmpty { return t }
        if let t = keychainGet() { UserDefaults.standard.set(t, forKey: k); return t }
        return nil
    }

    static func save(_ t: String) {
        UserDefaults.standard.set(t, forKey: k)
        AppGroup.id.flatMap { UserDefaults(suiteName: $0) }?.set(t, forKey: k)
        keychainSet(t)
    }

    static func clear() {
        UserDefaults.standard.removeObject(forKey: k)
        AppGroup.id.flatMap { UserDefaults(suiteName: $0) }?.removeObject(forKey: k)
    }

    // chaveiro com o grupo "<TEAM>.app.capifoco.shared" (só funciona se o perfil permitir; senão é ignorado)
    private static var group: String? {
        guard let team = AppGroup.teamID else { return nil }
        return team + ".app.capifoco.shared"
    }
    private static func base() -> [String: Any] {
        var q: [String: Any] = [kSecClass as String: kSecClassGenericPassword, kSecAttrService as String: service, kSecAttrAccount as String: "token"]
        if let g = group { q[kSecAttrAccessGroup as String] = g }
        return q
    }
    private static func keychainGet() -> String? {
        var q = base(); q[kSecReturnData as String] = true; q[kSecMatchLimit as String] = kSecMatchLimitOne
        var out: AnyObject?
        guard SecItemCopyMatching(q as CFDictionary, &out) == errSecSuccess, let d = out as? Data else { return nil }
        return String(data: d, encoding: .utf8)
    }
    private static func keychainSet(_ t: String) {
        SecItemDelete(base() as CFDictionary)
        var q = base(); q[kSecValueData as String] = Data(t.utf8); q[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlock
        SecItemAdd(q as CFDictionary, nil)
    }
}

extension Snap {
    /// estado no formato das funções do servidor (garmin_state / garmin_act)
    static func fromServer(_ d: [String: Any]) -> Snap? {
        guard let t = d["t"] as? [String: Any] else { return nil }
        func num(_ v: Any?) -> Double { (v as? Double) ?? Double((v as? Int) ?? 0) }
        var s = Snap()
        let now = Date().timeIntervalSince1970
        s.mode = (t["m"] as? String) ?? "focus"
        s.running = (t["r"] as? Bool) ?? false
        s.up = false
        let left = num(t["left"]) / 1000
        s.duration = max(1, num(t["dur"]) / 1000)
        if s.running { s.endsAt = now + left } else { s.left = max(0, left) }
        s.task = (t["tt"] as? String) ?? ""
        if let day = d["day"] as? [String: Any] {
            s.poms = Int(num(day["full"])); s.minutes = Int(num(day["min"]))
            let tot = Int(num(day["tot"])); if tot > 0 { s.goal = tot }
        }
        if let arr = d["tasks"] as? [[String: Any]] {
            let cur = t["task"] as? String
            s.tasks = arr.compactMap { x in
                guard let id = x["id"] as? String else { return nil }
                return TaskItem(id: id, title: (x["t"] as? String) ?? "", cur: id == cur)
            }
        }
        s.updated = now
        return s
    }
}
