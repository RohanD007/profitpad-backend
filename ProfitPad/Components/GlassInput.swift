//
//  GlassInput.swift
//  ProfitPad
//
//  Created by Rohan  Dengle on 11/21/25.
//

import SwiftUI

struct GlassInput: View {

    @Binding var text: String
    @FocusState private var focused: Bool

    var body: some View {
        TextField("", text: $text)
            .focused($focused)
            .padding()
            .background(
                RoundedRectangle(cornerRadius: 18)
                    .fill(.ultraThinMaterial)
                    .shadow(color: .white.opacity(focused ? 0.35 : 0.12),
                            radius: focused ? 20 : 8)
                    .overlay(
                        RoundedRectangle(cornerRadius: 18)
                            .stroke(
                                LinearGradient(colors: [.white.opacity(0.3),
                                                       .clear],
                                               startPoint: .topLeading,
                                               endPoint: .bottomTrailing),
                                lineWidth: 1.2
                            )
                    )
            )
            .animation(.easeInOut(duration: 0.3), value: focused)
    }
}
