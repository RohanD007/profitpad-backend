//
//  OverviewChatButton.swift
//  ProfitPad
//
//  Created by Rohan  Dengle on 11/24/25.
//

//
//  OverviewChatButton.swift
//  ProfitPad
//

import SwiftUI

struct OverviewChatButton: View {

    let color: Color
    let action: () -> Void

    @State private var glow = false

    var body: some View {
        Button(action: action) {
            HStack(spacing: 16) {

                ZStack {
                    Circle()
                        .fill(
                            LinearGradient(
                                colors: [color.opacity(0.80), color.opacity(0.45)],
                                startPoint: .topLeading,
                                endPoint: .bottomTrailing
                            )
                        )
                        .frame(width: 50, height: 50)

                    Image(systemName: "bubble.left.and.bubble.right.fill")
                        .foregroundColor(.white)
                        .font(.system(size: 22, weight: .bold))
                }

                VStack(alignment: .leading, spacing: 2) {
                    Text("Chat With Idea")
                        .foregroundColor(.white)
                        .font(.system(size: 18, weight: .semibold))

                    Text("Ask AI about this idea")
                        .foregroundColor(.white.opacity(0.6))
                        .font(.system(size: 14))
                }

                Spacer()

                Image(systemName: "chevron.right")
                    .foregroundColor(.white.opacity(0.45))
                    .font(.system(size: 20, weight: .bold))
            }
            .padding()
            .background(Color.black.opacity(0.55))
            .clipShape(RoundedRectangle(cornerRadius: 22))
            .overlay(
                RoundedRectangle(cornerRadius: 22)
                    .stroke(
                        LinearGradient(
                            colors: [color.opacity(glow ? 1 : 0.3),
                                     Color.orange.opacity(glow ? 1 : 0.3)],
                            startPoint: .topLeading,
                            endPoint: .bottomTrailing
                        ),
                        lineWidth: glow ? 3.2 : 1.6
                    )
            )
            .onAppear {
                withAnimation(.easeInOut(duration: 1.8).repeatForever(autoreverses: true)) {
                    glow.toggle()
                }
            }
        }
        .buttonStyle(.plain)
    }
}
