//
//  ChatBubble.swift
//  ProfitPad
//

import SwiftUI

struct ChatBubble: View {

    let message: ChatMessage   // <- ONLY argument

    var body: some View {
        HStack {
            if message.isUser {
                Spacer()
                bubble
            } else {
                bubble
                Spacer()
            }
        }
        .padding(.horizontal, 16)
        .padding(.vertical, 4)
    }

    private var bubble: some View {
        Text(message.text)
            .font(.system(size: 16))
            .foregroundColor(.white)
            .padding(.horizontal, 14)
            .padding(.vertical, 10)
            .background(
                Group {
                    if message.isUser {
                        LinearGradient(
                            colors: [.pink, .orange],
                            startPoint: .topLeading,
                            endPoint: .bottomTrailing
                        )
                    } else {
                        Color.white.opacity(0.08)
                    }
                }
            )
            .clipShape(RoundedRectangle(cornerRadius: 18, style: .continuous))
            .fixedSize(horizontal: false, vertical: true)
    }
}
