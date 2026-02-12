//
//  GlowCard.swift
//  ProfitPad
//
//  Created by Rohan  Dengle on 11/16/25.
//

import SwiftUI

struct GlowCard<Content: View>: View {
    var title: String
    @ViewBuilder var content: Content

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {
            Text(title)
                .font(.headline.bold())
                .foregroundColor(.white)

            content
        }
        .padding()
        .background(
            RoundedRectangle(cornerRadius: 20)
                .fill(Theme.card)
                .shadow(color: Theme.purpleGlow, radius: 12, x: 0, y: 0)
        )
        .overlay(
            RoundedRectangle(cornerRadius: 20)
                .stroke(Theme.border, lineWidth: 1)
        )
    }
}
