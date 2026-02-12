//
//  OverviewButton.swift
//  ProfitPad
//

import SwiftUI

struct OverviewButton: View {
    let title: String
    let subtitle: String
    let icon: String
    let color: Color
    let action: () -> Void

    @State private var glow = false

    var body: some View {
        Button(action: action) {
            HStack(spacing: 16) {

                ZStack {
                    Circle()
                        .fill(color.opacity(0.20))
                        .frame(width: 48, height: 48)

                    Image(systemName: icon)
                        .foregroundColor(color)
                        .font(.system(size: 22, weight: .bold))
                }

                VStack(alignment: .leading, spacing: 3) {
                    Text(title)
                        .foregroundColor(.white)
                        .font(.system(size: 18, weight: .semibold))
                        .lineLimit(1)

                    Text(subtitle)
                        .foregroundColor(.white.opacity(0.65))
                        .font(.system(size: 14))
                        .lineLimit(1)
                }

                Spacer()

                Image(systemName: "chevron.right")
                    .foregroundColor(.white.opacity(0.4))
                    .font(.system(size: 18))
            }
            .padding()
            .background(Color.black.opacity(0.55))
            .clipShape(RoundedRectangle(cornerRadius: 22))
            .overlay(
                RoundedRectangle(cornerRadius: 22)
                    .stroke(
                        LinearGradient(
                            colors: [
                                color.opacity(glow ? 1 : 0.4),
                                Color.orange.opacity(glow ? 1 : 0.4)
                            ],
                            startPoint: glow ? .topLeading : .bottomTrailing,
                            endPoint: glow ? .bottomTrailing : .topLeading
                        ),
                        lineWidth: glow ? 3.2 : 1.6
                    )
                    .shadow(color: color.opacity(glow ? 0.7 : 0.2),
                            radius: glow ? 14 : 5)
            )
            .onAppear {
                withAnimation(.easeInOut(duration: 2.0).repeatForever(autoreverses: true)) {
                    glow.toggle()
                }
            }
        }
    }
}
