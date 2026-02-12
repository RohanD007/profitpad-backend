//
//  IdeaCard.swift
//  ProfitPad
//
//  Created by Rohan  Dengle on 11/16/25.
//

import SwiftUI

struct IdeaCard: View {
    var idea: Idea

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(idea.title)
                .font(.headline.bold())
                .foregroundColor(.white)

            // ✅ use ideaDescription instead of ideaText
            Text(idea.ideaDescription)
                .font(.subheadline)
                .foregroundColor(.white.opacity(0.8))
                .lineLimit(3)
        }
        .padding()
        .background(Theme.card)
        .cornerRadius(18)
        .overlay(
            RoundedRectangle(cornerRadius: 18)
                .stroke(Theme.border, lineWidth: 1)
        )
    }
}
