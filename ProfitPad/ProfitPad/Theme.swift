//
//  Theme.swift
//  ProfitPad
//

import SwiftUI

// MARK: - ONE global hex initializer (ONLY HERE)
extension Color {
    init(hex: String) {
        let hex = hex.trimmingCharacters(in: CharacterSet.alphanumerics.inverted)
        var int: UInt64 = 0
        Scanner(string: hex).scanHexInt64(&int)

        let r = Double((int >> 16) & 0xFF) / 255
        let g = Double((int >> 8) & 0xFF) / 255
        let b = Double(int & 0xFF) / 255

        self.init(red: r, green: g, blue: b)
    }
}

// MARK: - APP THEME COLORS
struct Theme {
    static let purple = Color(hex: "#A259FF")
    static let purpleGlow = Color(hex: "#8B4DFF").opacity(0.6)
    static let orange = Color(hex: "#F77F00")
    static let orange2 = Color(hex: "#F05D23")
    static let bg = Color(hex: "#0D0B1F")
    static let card = Color(hex: "#1A162B")

    // ADD THIS BACK
    static let border = Color(hex: "#2C2342")

    static let gradient = LinearGradient(
        colors: [purple, orange2],
        startPoint: .leading,
        endPoint: .trailing
    )
}
