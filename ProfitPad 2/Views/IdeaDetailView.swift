//
//  IdeaDetailView.swift
//  ProfitPad
//

import SwiftUI

struct IdeaDetailView: View {
    var idea: Idea

    var body: some View {
        VStack(spacing: 20) {

            // MARK: - Idea Description
            GlowCard(title: "Generated Idea") {
                Text(idea.ideaDescription)
                    .foregroundColor(.white)
            }

            // MARK: - Monetization
            GlowCard(title: "Monetization") {
                VStack(alignment: .leading, spacing: 6) {
                    ForEach(idea.monetization, id: \.self) { bullet in
                        Text("• \(bullet.capitalized)")
                            .foregroundColor(.white)
                    }
                }
            }

            // MARK: - Quick Actions
            GlowCard(title: "Quick Actions") {
                VStack(alignment: .leading, spacing: 8) {
                    ForEach(idea.actions, id: \.self) { step in
                        Text("• \(step.capitalized)")
                            .foregroundColor(.white.opacity(0.9))
                    }
                }
            }

            // MARK: - Copy Button
            GradientButton(title: "Copy Idea") {
                UIPasteboard.general.string = idea.ideaDescription
            }
        }
        .padding()
    }
}
