//
//  LandingView.swift
//  ProfitPad
//

import SwiftUI

struct LandingView: View {

    @State private var showHowItWorks = false
    @Binding var selectedTab: Int   // Tab index from ContentView

    @State private var titleGlow = false
    @State private var floatEffect = false

    var body: some View {
        ZStack {

            // MARK: - LIVE BACKGROUND + VIGNETTE
            LiveBackground()
                .ignoresSafeArea()

            LinearGradient(
                colors: [
                    Color.black.opacity(0.0),
                    Color.black.opacity(0.35)
                ],
                startPoint: .top,
                endPoint: .bottom
            )
            .ignoresSafeArea()

            VStack(spacing: 32) {

                // MARK: - FLOATING PROFITPAD TITLE
                Text("ProfitPad")
                    .font(.system(size: 46, weight: .heavy))
                    .foregroundStyle(
                        LinearGradient(
                            colors: [
                                Color(hex: "#FF00FF"),
                                Color(hex: "#FF7F50")
                            ],
                            startPoint: .leading,
                            endPoint: .trailing
                        )
                    )
                    .shadow(color: Color(hex:"#FF00FF").opacity(0.55), radius: 18)
                    .shadow(color: Color(hex:"#FF7F50").opacity(0.55), radius: 18)
                    .offset(y: floatEffect ? -6 : 6)
                    .animation(
                        .easeInOut(duration: 3.0).repeatForever(autoreverses: true),
                        value: floatEffect
                    )
                    .padding(.top, 52)

                // MARK: - HERO COPY
                VStack(spacing: 8) {
                    Text("Turn Your Daily Thoughts Into")
                        .font(.system(size: 22, weight: .semibold))
                        .foregroundColor(.white.opacity(0.92))
                        .lineLimit(1)
                        .minimumScaleFactor(0.7)

                    Text("Micro-Business Ideas")
                        .font(.system(size: 30, weight: .heavy))
                        .foregroundStyle(
                            LinearGradient(
                                colors: [
                                    Color(hex:"#FF7F50"),
                                    Color(hex:"#FF00FF")
                                ],
                                startPoint: .leading,
                                endPoint: .trailing
                            )
                        )
                        .lineLimit(1)
                        .minimumScaleFactor(0.7)
                        .shadow(color: Color(hex:"#FF00FF").opacity(0.25), radius: 10)
                }
                .multilineTextAlignment(.center)
                .padding(.horizontal, 32)
                .opacity(titleGlow ? 1.0 : 0.85)
                .animation(
                    .easeInOut(duration: 2.4).repeatForever(autoreverses: true),
                    value: titleGlow
                )

                // ❌ SUBTITLE REMOVED COMPLETELY

                Spacer()

                // MARK: - BUTTONS (NO GLASS CONTAINER)
                VStack(spacing: 18) {

                    sexyPrimaryButton(title: "Get Started") {
                        selectedTab = 1   // go to Generate tab
                    }

                    sexySecondaryButton(title: "How It Works") {
                        showHowItWorks = true
                    }

                }
                .padding(.horizontal, 24)
                .padding(.bottom, 40)
            }
        }
        .onAppear {
            floatEffect = true
            titleGlow = true
        }
        .overlay(
            Group {
                if showHowItWorks {
                    HowItWorksPopup(isShowing: $showHowItWorks)
                }
            }
        )
    }

    // MARK: - PRIMARY BUTTON
    private func sexyPrimaryButton(title: String, action: @escaping () -> Void) -> some View {
        Button {
            UIImpactFeedbackGenerator(style: .medium).impactOccurred()
            action()
        } label: {
            ZStack {
                // soft outer glow
                RoundedRectangle(cornerRadius: 24)
                    .fill(
                        LinearGradient(
                            colors: [
                                Color(hex:"#4B2FFF").opacity(0.7),
                                Color(hex:"#FF2EC6").opacity(0.7)
                            ],
                            startPoint: .leading,
                            endPoint: .trailing
                        )
                    )
                    .blur(radius: 18)

                // solid inner button
                RoundedRectangle(cornerRadius: 24)
                    .fill(
                        LinearGradient(
                            colors: [
                                Color(hex:"#4B2FFF"),
                                Color(hex:"#FF2EC6")
                            ],
                            startPoint: .leading,
                            endPoint: .trailing
                        )
                    )
                    .shadow(color: Color(hex:"#4B2FFF").opacity(0.4), radius: 10, x: 0, y: 6)
                    .shadow(color: Color(hex:"#FF2EC6").opacity(0.4), radius: 10, x: 0, y: 6)

                Text(title)
                    .font(.system(size: 20, weight: .bold))
                    .foregroundColor(.white)
                    .shadow(color: .black.opacity(0.5), radius: 4)
            }
            .frame(height: 56)
        }
        .buttonStyle(.plain)
    }

    // MARK: - SECONDARY BUTTON
    private func sexySecondaryButton(title: String, action: @escaping () -> Void) -> some View {
        Button {
            UIImpactFeedbackGenerator(style: .light).impactOccurred()
            action()
        } label: {
            ZStack {
                RoundedRectangle(cornerRadius: 24)
                    .fill(
                        LinearGradient(
                            colors: [
                                Color.black.opacity(0.7),
                                Color.black.opacity(0.9)
                            ],
                            startPoint: .top,
                            endPoint: .bottom
                        )
                    )
                    .overlay(
                        RoundedRectangle(cornerRadius: 24)
                            .stroke(
                                LinearGradient(
                                    colors: [
                                        Color(hex:"#FF7F50").opacity(0.8),
                                        Color(hex:"#FF00FF").opacity(0.8)
                                    ],
                                    startPoint: .leading,
                                    endPoint: .trailing
                                ),
                                lineWidth: 1.4
                            )
                    )
                    .shadow(color: .black.opacity(0.5), radius: 10, x: 0, y: 6)

                Text(title)
                    .font(.system(size: 18, weight: .semibold))
                    .foregroundColor(.white)
                    .shadow(color: .black.opacity(0.4), radius: 3)
            }
            .frame(height: 52)
        }
        .buttonStyle(.plain)
    }
}
