//  InputCard.swift
//  ProfitPad

import SwiftUI

struct InputCard: View {
    let title: String
    @Binding var text: String

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {
            Text(title)
                .font(.system(size: 18, weight: .semibold))
                .foregroundColor(.white)

            TextField("Type here...", text: $text)
                .textFieldStyle(.plain)
                .foregroundColor(.white)
                .padding()
                .background(Color.white.opacity(0.07))
                .cornerRadius(16)
        }
        .padding(.horizontal)
    }
}
