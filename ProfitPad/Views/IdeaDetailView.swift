//
//  IdeaDetailView.swift
//  ProfitPad
//

import SwiftUI

struct IdeaDetailView: View {
    var idea: Idea

    @State private var navigateToChat = false
    @State private var animateHook = false
    @State private var animateDescription: [Bool] = []
    @State private var animateMonetization: [Bool] = []
    @State private var animateActions: [Bool] = []
    
    // MARK: - Hook = First sentence only
    private var hook: String {
        let firstSentence = idea.ideaDescription
            .split(separator: ".")
            .map { String($0).trimmingCharacters(in: .whitespacesAndNewlines) }
            .first ?? ""

        return firstSentence
    }

    // MARK: - Description bullets
    private var descriptionBullets: [String] {

        let cleaned = idea.ideaDescription
            .replacingOccurrences(of: "•", with: "\n")
            .replacingOccurrences(of: "  ", with: " ")
            .trimmingCharacters(in: .whitespacesAndNewlines)

        var lines = cleaned.components(separatedBy: .newlines)

        if lines.count < 2 {
            lines = idea.ideaDescription
                .split(separator: ".")
                .map { String($0).trimmingCharacters(in: .whitespacesAndNewlines) }
        }

        return Array(
            lines.map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }
                .filter { !$0.isEmpty }
                .dropFirst()
        )
    }

    var body: some View {
        ScrollView {
            VStack(spacing: 22) {

                Text("Idea Description")
                    .font(.system(size: 28, weight: .bold))
                    .foregroundStyle(
                        LinearGradient(colors: [.pink, .orange],
                                       startPoint: .leading,
                                       endPoint: .trailing)
                    )
                    .padding(.top, 8)
                    .opacity(animateHook ? 1 : 0)
                    .offset(y: animateHook ? 0 : 20)

                // HOOK CARD
                VStack(alignment: .leading, spacing: 10) {

                    Text("Hook")
                        .font(.system(size: 22, weight: .semibold))
                        .foregroundStyle(
                            LinearGradient(colors: [.yellow, .orange],
                                           startPoint: .leading,
                                           endPoint: .trailing)
                        )

                    Text("• \(hook)")
                        .font(.system(size: 18, weight: .medium))
                        .foregroundStyle(
                            LinearGradient(colors: [.yellow, .orange],
                                           startPoint: .topLeading,
                                           endPoint: .bottomTrailing)
                        )
                }
                .padding(20)
                .background(Color.white.opacity(0.07))
                .cornerRadius(18)
                .opacity(animateHook ? 1 : 0)
                .offset(y: animateHook ? 0 : 20)

                // DESCRIPTION SECTION
                VStack(alignment: .leading, spacing: 10) {

                    Text("Description")
                        .font(.system(size: 22, weight: .semibold))
                        .foregroundStyle(
                            LinearGradient(colors: [.blue, .purple],
                                           startPoint: .leading,
                                           endPoint: .trailing)
                        )

                    ForEach(descriptionBullets.indices, id: \.self) { i in
                        Text("• \(descriptionBullets[i])")
                            .foregroundStyle(
                                LinearGradient(colors: [.blue, .purple],
                                               startPoint: .topLeading,
                                               endPoint: .bottomTrailing)
                            )
                            .font(.system(size: 17))
                            .opacity(animateDescription.count > i && animateDescription[i] ? 1 : 0)
                            .offset(y: animateDescription.count > i && animateDescription[i] ? 0 : 20)
                            .onAppear {
                                DispatchQueue.main.asyncAfter(deadline: .now() + 0.15 + Double(i) * 0.08) {
                                    animateDescription[i] = true
                                }
                            }
                    }
                }
                .padding(20)
                .background(Color.white.opacity(0.07))
                .cornerRadius(18)

                // MONETIZATION
                GlowCard(title: "Monetization") {
                    VStack(alignment: .leading, spacing: 6) {
                        ForEach(idea.monetization.indices, id: \.self) { i in
                            Text("• \(idea.monetization[i])")
                                .foregroundColor(.white)
                                .opacity(animateMonetization.count > i && animateMonetization[i] ? 1 : 0)
                                .offset(y: animateMonetization.count > i && animateMonetization[i] ? 0 : 20)
                                .onAppear {
                                    DispatchQueue.main.asyncAfter(deadline: .now() + 0.25 + Double(i) * 0.08) {
                                        animateMonetization[i] = true
                                    }
                                }
                        }
                    }
                }

                // ACTIONS
                GlowCard(title: "Quick Actions") {
                    VStack(alignment: .leading, spacing: 8) {
                        ForEach(idea.actions.indices, id: \.self) { i in
                            Text("• \(idea.actions[i])")
                                .foregroundColor(.white.opacity(0.9))
                                .opacity(animateActions.count > i && animateActions[i] ? 1 : 0)
                                .offset(y: animateActions.count > i && animateActions[i] ? 0 : 20)
                                .onAppear {
                                    DispatchQueue.main.asyncAfter(deadline: .now() + 0.35 + Double(i) * 0.08) {
                                        animateActions[i] = true
                                    }
                                }
                        }
                    }
                }

                GradientButton(title: "Copy Idea") {
                    UIPasteboard.general.string = idea.ideaDescription
                }

                GradientButton(title: "Chat With This Idea") {
                    navigateToChat = true
                }

            }
            .padding()
        }
        .onAppear {
            animateHook = false
            animateDescription = Array(repeating: false, count: descriptionBullets.count)
            animateMonetization = Array(repeating: false, count: idea.monetization.count)
            animateActions = Array(repeating: false, count: idea.actions.count)

            DispatchQueue.main.asyncAfter(deadline: .now() + 0.05) {
                animateHook = true
            }
        }
        .navigationDestination(isPresented: $navigateToChat) {
            ChatWithIdea(idea: idea)
        }
    }
}
