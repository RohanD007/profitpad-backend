//
//  TabButton.swift
//  ProfitPad
//

import SwiftUI

struct TabButton: View {

    let title: String
    let subtitle: String
    let icon: String
    let color: Color
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: 16) {

                ZStack {
                    Circle()
                        .fill(color.opacity(0.2))
                        .frame(width: 44, height: 44)

                    Image(systemName: icon)
                        .font(.system(size: 22, weight: .semibold))
                        .foregroundColor(color)
                }

                VStack(alignment: .leading, spacing: 4) {
                    Text(title)
                        .foregroundColor(.white)
                        .font(.system(size: 18, weight: .semibold))

                    Text(subtitle)
                        .foregroundColor(.white.opacity(0.6))
                        .font(.system(size: 14))
                }

                Spacer()

                Image(systemName: "chevron.right")
                    .foregroundColor(.white.opacity(0.5))
            }
            .padding()
            .background(Color.white.opacity(0.05))
            .overlay(
                RoundedRectangle(cornerRadius: 20)
                    .stroke(
                        LinearGradient(colors: [.purple, .pink, .orange],
                                       startPoint: .leading,
                                       endPoint: .trailing),
                        lineWidth: 1
                    )
            )
            .cornerRadius(20)
        }
        .buttonStyle(.plain)
    }
}
