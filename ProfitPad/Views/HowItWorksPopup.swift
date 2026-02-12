//
//  HowItWorksPopup.swift
//  ProfitPad
//

import SwiftUI

struct HowItWorksPopup: View {

    @Binding var isShowing: Bool
    @State private var animateBullets = false

    var body: some View {
        ZStack {
            Color.black.opacity(0.55)
                .ignoresSafeArea()
                .onTapGesture { isShowing = false }

            VStack(spacing: 20) {

                // HEADER
                HStack {
                    VStack(alignment: .leading, spacing: 6) {
                        Text("How It Works")
                            .font(.system(size: 26, weight: .heavy))
                            .foregroundStyle(
                                LinearGradient(colors: [.pink, .orange],
                                               startPoint: .leading,
                                               endPoint: .trailing)
                            )

                        Text("3 Easy Steps")
                            .font(.system(size: 22, weight: .black))
                            .foregroundStyle(
                                LinearGradient(
                                    colors: [
                                        Color(hex:"#8DFF57"),
                                        Color(hex:"#36FFC7"),
                                        Color(hex:"#B8FF41")
                                    ],
                                    startPoint: .leading,
                                    endPoint: .trailing
                                )
                            )
                            .padding(.leading, 2)
                    }

                    Spacer()

                    Button(action: { isShowing = false }) {
                        Image(systemName: "xmark.circle.fill")
                            .font(.system(size: 32))
                            .foregroundColor(.white)
                    }
                }
                .padding(.horizontal)

                // BULLET CONTENT
                VStack(alignment: .leading, spacing: 24) {

                    animatedBullet(
                        "Enter your problem and advantage — no forms, no friction.",
                        index: 0
                    )

                    animatedBullet(
                        "ProfitPad’s refined AI crafts a unique, patent-safe micro-business idea tailored for you.",
                        index: 1
                    )

                    animatedBullet(
                        "You instantly receive a complete blueprint: title, hook, key points, monetization paths, actions, and platforms.",
                        index: 2
                    )

                }
                .padding(.horizontal, 22)
                .padding(.top, 6)

                Spacer(minLength: 12)
            }
            .frame(maxWidth: 360)
            .padding()
            .background(
                RoundedRectangle(cornerRadius: 22)
                    .fill(Color.black.opacity(0.85))
                    .overlay(
                        RoundedRectangle(cornerRadius: 22)
                            .stroke(
                                LinearGradient(colors: [.pink, .orange],
                                               startPoint: .topLeading,
                                               endPoint: .bottomTrailing),
                                lineWidth: 3
                            )
                    )
            )
            .onAppear {
                animateBullets = true
            }
        }
    }

    // MARK: - ANIMATED PREMIUM BULLET COMPONENT (V2)
    private func animatedBullet(_ text: String, index: Int) -> some View {
        HStack(alignment: .top, spacing: 14) {

            // ANIMATED GLOWING BULLET
            Circle()
                .fill(
                    LinearGradient(
                        colors: [
                            Color(hex:"#FF00FF"),
                            Color(hex:"#FF7F50")
                        ],
                        startPoint: .topLeading,
                        endPoint: .bottomTrailing
                    )
                )
                .frame(width: 10, height: 10)
                .shadow(color: Color(hex:"#FF00FF").opacity(0.8), radius: 8)
                .shadow(color: Color(hex:"#FF7F50").opacity(0.7), radius: 6)
                .scaleEffect(animateBullets ? 1.15 : 0.85)
                .animation(
                    .easeInOut(duration: 1.6)
                        .repeatForever(autoreverses: true)
                        .delay(0.25 * Double(index)),
                    value: animateBullets
                )
                .offset(y: 4)

            // SLIDE-IN TEXT
            Text(text)
                .font(.system(size: 16.2, weight: .semibold))
                .foregroundColor(Color(hex:"#E9F8FF").opacity(0.96))  // premium bluish-white
                .lineSpacing(4)
                .multilineTextAlignment(.leading)
                .opacity(animateBullets ? 1 : 0)
                .offset(x: animateBullets ? 0 : 12)
                .animation(
                    .spring(response: 0.55, dampingFraction: 0.85)
                        .delay(0.15 + 0.2 * Double(index)),
                    value: animateBullets
                )
        }
    }
}
