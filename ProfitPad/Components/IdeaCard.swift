//
//  IdeaCard.swift
//  ProfitPad
//

import SwiftUI

struct IdeaCard: View {

    let idea: Idea
    let action: () -> Void
    @State private var glow = false
    @State private var press = false

    var body: some View {
        Button {
            press = true
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.12) {
                press = false
                action()
            }
        } label: {
            ZStack {
                RoundedRectangle(cornerRadius: 22)
                    .fill(Color.white.opacity(0.085))
                    .background(.ultraThinMaterial.opacity(0.06))
                    .blur(radius: 1)
                    .overlay(glowBorder)
                    .scaleEffect(press ? 0.97 : 1.0)

                VStack(alignment: .leading, spacing: 10) {

                    // Title
                    Text(idea.title)
                        .font(.system(size: 18, weight: .semibold))
                        .foregroundColor(.white)
                        .lineLimit(3)
                        .minimumScaleFactor(0.55)

                    // Date
                    Text(idea.date.formatted(date: .abbreviated, time: .shortened))
                        .foregroundColor(.white.opacity(0.65))
                        .font(.system(size: 13))

                    HStack {
                        Spacer()
                        Image(systemName: idea.isFavorite ? "heart.fill" : "heart")
                            .foregroundColor(idea.isFavorite ? .pink : .white.opacity(0.5))
                    }
                }
                .padding(16)
            }
        }
        .buttonStyle(.plain)
        .onAppear {
            withAnimation(.easeInOut(duration: 1.6).repeatForever(autoreverses: true)) {
                glow.toggle()
            }
        }
    }

    private var glowBorder: some View {
        RoundedRectangle(cornerRadius: 22)
            .stroke(
                LinearGradient(
                    colors: [
                        Color.pink.opacity(glow ? 1.0 : 0.3),
                        Color.orange.opacity(glow ? 1.0 : 0.3)
                    ],
                    startPoint: .topLeading,
                    endPoint: .bottomTrailing
                ),
                lineWidth: glow ? 3 : 1.4
            )
            .shadow(color: .pink.opacity(glow ? 0.55 : 0.2), radius: glow ? 12 : 4)
            .shadow(color: .orange.opacity(glow ? 0.55 : 0.2), radius: glow ? 12 : 4)
    }
}
