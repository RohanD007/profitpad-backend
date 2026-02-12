//
//  Theme.swift
//  ProfitPad
//
//  Created by Rohan  Dengle on 11/15/25.
//

import SwiftUI

struct Theme {
    static let purple = Color(hex: "#A259FF")
    static let purpleGlow = Color(hex: "#8B4DFF").opacity(0.6)
    static let orange = Color(hex: "#F77F00")
    static let orange2 = Color(hex: "#F05D23")
    static let bg = Color(hex: "#0D0B1F")
    static let card = Color(hex: "#1A162B")
    static let border = Color(hex: "#2C2342")

    static let gradient = LinearGradient(
        colors: [purple, orange2],
        startPoint: .leading,
        endPoint: .trailing
    )
}

extension Color {
    init(hex: String) {
        let scanner = Scanner(string: hex)
        _ = scanner.scanString("#")
        var rgb: UInt64 = 0
        scanner.scanHexInt64(&rgb)
        self.init(
            red: Double((rgb >> 16) & 0xFF) / 255,
            green: Double((rgb >> 8) & 0xFF) / 255,
            blue: Double(rgb & 0xFF) / 255
        )
    }
}
