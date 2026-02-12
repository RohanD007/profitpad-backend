//
//  LandingView.swift
//  ProfitPad
//

import SwiftUI

struct LandingView: View {

    var body: some View {
        ZStack {
            LinearGradient(colors: [Color.black,
                                    Color(red: 0.05, green: 0.0, blue: 0.15)],
                           startPoint: .top,
                           endPoint: .bottom)
            .ignoresSafeArea()

            VStack(spacing: 40) {

                Text("Turn Your Daily Thoughts Into")
                    .font(.system(size: 32, weight: .bold))
                    .foregroundColor(.white)
                    .multilineTextAlignment(.center)

                Text("Micro-Business Ideas")
                    .font(.system(size: 36, weight: .heavy))
                    .foregroundStyle(
                        LinearGradient(colors: [.purple, .pink, .orange],
                                       startPoint: .leading,
                                       endPoint: .trailing)
                    )
                    .multilineTextAlignment(.center)

                VStack(spacing: 18) {
                    GradientButton(title: "Get Started", action: {})
                    GradientButton(title: "See Live Demo", action: {})
                }
                .padding(.horizontal, 40)

                Spacer()
            }
            .padding(.top, 80)
        }
    }
}
