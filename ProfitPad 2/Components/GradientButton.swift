//  GradientButton.swift
//  ProfitPad

import SwiftUI

struct GradientButton: View {
    let title: String
    let action: () -> Void

    var body: some View {
        Button(action: action) {
            Text(title)
                .font(.system(size: 20, weight: .semibold))
                .foregroundColor(.white)
                .frame(maxWidth: .infinity)
                .padding()
                .background(
                    LinearGradient(colors: [.purple, .pink, .orange],
                                   startPoint: .leading,
                                   endPoint: .trailing)
                )
                .cornerRadius(20)
                .shadow(color: .purple.opacity(0.6), radius: 16, x: 0, y: 10)
        }
        .buttonStyle(.plain)
    }
}
