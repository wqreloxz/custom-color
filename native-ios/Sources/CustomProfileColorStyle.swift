import Foundation
import UIKit

/// Local appearance for the active account in this client. No Telegram RPCs.
public struct CustomProfileColorStyle: Codable, Equatable {
    public enum Mode: String, Codable { case backgrounds, custom }
    public enum Glyph: String, Codable, CaseIterable {
        case none, apple, leaf, star, heart, bolt, sparkles, fire, moon, butterfly, flower, cat

        public var title: String {
            switch self {
            case .apple: return "Apple logo"
            case .bolt: return "Lightning"
            default: return rawValue.capitalized
            }
        }

        public var emoji: String? {
            switch self {
            case .none, .apple: return nil
            case .leaf: return "🍃"
            case .star: return "⭐"
            case .heart: return "❤️"
            case .bolt: return "⚡"
            case .sparkles: return "✨"
            case .fire: return "🔥"
            case .moon: return "🌙"
            case .butterfly: return "🦋"
            case .flower: return "🌸"
            case .cat: return "🐱"
            }
        }

        public func image(asTemplate: Bool = false) -> UIImage? {
            if self == .apple { return (UIImage(systemName: "apple.logo") ?? UIImage(systemName: "leaf.fill"))?.withRenderingMode(.alwaysTemplate) }
            guard let emoji else { return nil }
            let size = CGSize(width: 32, height: 32)
            let attributes: [NSAttributedString.Key: Any] = [.font: UIFont.systemFont(ofSize: 24)]
            let text = emoji as NSString
            let bounds = text.size(withAttributes: attributes)
            return UIGraphicsImageRenderer(size: size).image { _ in
                text.draw(at: CGPoint(x: (size.width - bounds.width) / 2, y: (size.height - bounds.height) / 2), withAttributes: attributes)
            }.withRenderingMode(asTemplate ? .alwaysTemplate : .alwaysOriginal)
        }
    }

    public var mode: Mode
    public var rgb: UInt32
    public var secondRGB: UInt32?
    public var glyph: Glyph

    public init(mode: Mode = .custom, rgb: UInt32 = 0, secondRGB: UInt32? = nil, glyph: Glyph = .apple) {
        self.mode = mode
        self.rgb = rgb & 0xFFFFFF
        self.secondRGB = secondRGB.map { $0 & 0xFFFFFF }
        self.glyph = glyph
    }

    public static let didChange = Notification.Name("Gram.CustomProfileColorStyle.DidChange")
    private static func key(_ account: Int64) -> String { "gram.local-profile-colors.v1.\(account)" }

    public static func load(account: Int64) -> Self? {
        guard let data = UserDefaults.standard.data(forKey: self.key(account)),
              let style = try? JSONDecoder().decode(Self.self, from: data),
              style.rgb <= 0xFFFFFF, (style.secondRGB ?? 0) <= 0xFFFFFF else { return nil }
        return style
    }

    public static func save(_ style: Self?, account: Int64) {
        let key = self.key(account)
        if let style {
            guard let data = try? JSONEncoder().encode(style) else { return }
            UserDefaults.standard.set(data, forKey: key)
        } else {
            UserDefaults.standard.removeObject(forKey: key)
        }
        NotificationCenter.default.post(name: self.didChange, object: nil, userInfo: ["account": NSNumber(value: account)])
    }

    public static func parseHEX(_ input: String) -> UInt32? {
        var text = input.trimmingCharacters(in: .whitespacesAndNewlines)
        if text.hasPrefix("#") { text.removeFirst() }
        guard (text.count == 3 || text.count == 6),
              text.utf8.allSatisfy({ (48...57).contains($0) || (65...70).contains($0) || (97...102).contains($0) }) else { return nil }
        if text.count == 3 { text = text.map { String(repeating: String($0), count: 2) }.joined() }
        return UInt32(text, radix: 16)
    }

    public static func formatHEX(_ rgb: UInt32) -> String { String(format: "#%06X", rgb & 0xFFFFFF) }

    public static func uiColor(_ rgb: UInt32) -> UIColor {
        UIColor(red: CGFloat((rgb >> 16) & 255) / 255, green: CGFloat((rgb >> 8) & 255) / 255,
                blue: CGFloat(rgb & 255) / 255, alpha: 1)
    }

    public static func rgb(_ color: UIColor) -> UInt32 {
        var r: CGFloat = 0, g: CGFloat = 0, b: CGFloat = 0, a: CGFloat = 0
        guard color.getRed(&r, green: &g, blue: &b, alpha: &a) else { return 0 }
        return (UInt32((r * 255).rounded()) << 16) | (UInt32((g * 255).rounded()) << 8) | UInt32((b * 255).rounded())
    }

    /// The native profile uses light labels. Cap display brightness without changing stored RGB.
    public static func coverColor(_ rgb: UInt32) -> UIColor {
        if rgb == 0 { return UIColor(white: 0.11, alpha: 1) }
        var h: CGFloat = 0, s: CGFloat = 0, v: CGFloat = 0, a: CGFloat = 0
        _ = uiColor(rgb).getHue(&h, saturation: &s, brightness: &v, alpha: &a)
        return UIColor(hue: h, saturation: s, brightness: min(0.58, v), alpha: 1)
    }
}
