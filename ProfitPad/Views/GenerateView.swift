//
//  GenerateView.swift
//  ProfitPad
//

import SwiftUI

struct GenerateView: View {

    @EnvironmentObject var ideaStore: IdeaStore

    @State private var problem: String = ""
    @State private var advantage: String = ""

    @State private var generatedIdea: Idea? = nil
    @State private var isLoading: Bool = false
    @State private var showResult: Bool = false

    // Popup states
    @State private var showDetail: Bool = false
    @State private var selectedTab: IdeaTab? = nil

    var body: some View {
        ZStack {
            LiveBackground().ignoresSafeArea()

            if showResult, let idea = generatedIdea {
                resultScreen(for: idea)
                    .transition(.opacity)
            } else {
                inputScreen
                    .transition(.opacity)
            }

            // 🔥 Popup overlay for the 3 buttons
            if showDetail,
               let idea = generatedIdea,
               let tab = selectedTab {

                ZStack {
                    Color.black.opacity(0.45)
                        .ignoresSafeArea()

                    PopupCard(
                        tab: tab,
                        idea: idea,
                        isShowing: Binding(
                            get: { showDetail },
                            set: { v in showDetail = v }
                        )
                    )
                    .transition(.opacity)
                }
                .zIndex(9999)
            }
        }
        .ignoresSafeArea(.keyboard)
        .animation(.easeInOut(duration: 0.25), value: showResult)
        .animation(.easeInOut(duration: 0.25), value: showDetail)
    }

    // MARK: - INPUT SCREEN
    private var inputScreen: some View {
        VStack(spacing: 32) {

            Spacer().frame(height: 70)

            sexyTitleHeader
            inputFields

            Spacer().frame(height: 40)
        }
        .padding(.horizontal, 22)
        .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
    }

    // MARK: - TITLE
    private var sexyTitleHeader: some View {
        VStack(spacing: 4) {

            Text("Generate")
                .font(.system(size: 38, weight: .heavy))
                .foregroundStyle(
                    LinearGradient(
                        colors: [Color(hex:"#FF00B8"), Color(hex:"#FF7F50")],
                        startPoint: .leading,
                        endPoint: .trailing
                    )
                )

            Text("Your Idea")
                .font(.system(size: 38, weight: .heavy))
                .foregroundStyle(
                    LinearGradient(
                        colors: [Color(hex:"#A44CFF"), Color(hex:"#FF00FF")],
                        startPoint: .leading,
                        endPoint: .trailing
                    )
                )
        }
        .frame(maxWidth: .infinity)
    }

    // MARK: - INPUT FIELDS
    private var inputFields: some View {
        VStack(alignment: .leading, spacing: 40) {

            VStack(alignment: .leading, spacing: 10) {
                Text("What's your Problem?")
                    .font(.system(size: 20, weight: .semibold))
                    .foregroundStyle(
                        LinearGradient(
                            colors: [Color(hex:"#FF7F50"), Color(hex:"#FF2EC6")],
                            startPoint: .leading, endPoint: .trailing
                        )
                    )

                InputCard(title: "", text: $problem)
            }

            VStack(alignment: .leading, spacing: 10) {
                Text("What's your Advantage?")
                    .font(.system(size: 20, weight: .semibold))
                    .foregroundStyle(
                        LinearGradient(
                            colors: [Color(hex:"#FF00FF"), Color(hex:"#A44CFF")],
                            startPoint: .leading, endPoint: .trailing
                        )
                    )

                InputCard(title: "", text: $advantage)
            }

            sexyGenerateButton
        }
    }

    // MARK: - GENERATE BUTTON
    private var sexyGenerateButton: some View {
        Button {
            UIImpactFeedbackGenerator(style: .medium).impactOccurred()
            generate()
        } label: {
            Text(isLoading ? "Generating…" : "Generate")
                .font(.system(size: 22, weight: .bold))
                .foregroundColor(.white)
                .frame(maxWidth: .infinity)
                .padding()
                .background(
                    LinearGradient(
                        colors: [Color(hex:"#FF00FF"), Color(hex:"#FF7F50")],
                        startPoint: .leading,
                        endPoint: .trailing
                    )
                )
                .cornerRadius(26)
                .shadow(color: .pink.opacity(0.4), radius: 12, x: 0, y: 4)
        }
        .disabled(isLoading || problem.isEmpty || advantage.isEmpty)
    }

    // MARK: - RESULT SCREEN
    private func resultScreen(for idea: Idea) -> some View {
        VStack(spacing: 28) {

            Spacer().frame(height: 60)

            Text(idea.title)
                .font(.system(size: 32, weight: .heavy))
                .multilineTextAlignment(.center)
                .foregroundStyle(
                    LinearGradient(
                        colors: [.pink, .orange],
                        startPoint: .leading,
                        endPoint: .trailing
                    )
                )
                .padding(.horizontal)

            VStack(spacing: 18) {

                Button { openPopup(.description) } label: {
                    bigResultButton(title: "Idea Description",
                                    subtitle: "Explore concept",
                                    icon: "lightbulb.fill",
                                    color: .yellow)
                }

                Button { openPopup(.monetization) } label: {
                    bigResultButton(title: "Monetization Potential",
                                    subtitle: "Revenue model",
                                    icon: "chart.bar.fill",
                                    color: .green)
                }

                Button { openPopup(.actions) } label: {
                    bigResultButton(title: "Quick Actions",
                                    subtitle: "Start today",
                                    icon: "bolt.fill",
                                    color: .blue)
                }
            }

            Text(idea.isPatentSafe ? "Not Patented — Safe ✔"
                                   : "Patent Conflict Possible ✘")
                .foregroundColor(idea.isPatentSafe ? .green : .red)
                .font(.headline)
                .padding(.top, 10)

            // 🔥🔥 NEW DARK CYBER-NEON BUTTON 🔥🔥
            Button {
                resetToGenerateScreen()
            } label: {
                ZStack {
                    RoundedRectangle(cornerRadius: 26)
                        .fill(
                            LinearGradient(
                                colors: [
                                    Color(hex:"#0A0A0F"),
                                    Color(hex:"#1A1A2E")
                                ],
                                startPoint: .topLeading,
                                endPoint: .bottomTrailing
                            )
                        )
                        .overlay(
                            RoundedRectangle(cornerRadius: 26)
                                .stroke(
                                    LinearGradient(
                                        colors: [
                                            Color(hex:"#6A00FF").opacity(0.85),
                                            Color(hex:"#FF0090").opacity(0.85)
                                        ],
                                        startPoint: .leading,
                                        endPoint: .trailing
                                    ),
                                    lineWidth: 3
                                )
                                .shadow(color: Color(hex:"#6A00FF").opacity(0.6), radius: 10)
                                .shadow(color: Color(hex:"#FF0090").opacity(0.6), radius: 10)
                        )
                        .frame(height: 60)

                    Text("Generate New Idea")
                        .font(.system(size: 22, weight: .bold))
                        .foregroundColor(.white)
                        .shadow(color: .black.opacity(0.4), radius: 4)
                }
                .padding(.horizontal, 40)
            }

            Spacer()
        }
        .padding(.horizontal, 24)
    }

    // MARK: - BIG RESULT BUTTON
    private func bigResultButton(title: String, subtitle: String, icon: String, color: Color) -> some View {
        HStack(spacing: 14) {
            ZStack {
                Circle()
                    .fill(color.opacity(0.18))
                    .frame(width: 40, height: 40)

                Image(systemName: icon)
                    .foregroundColor(color)
                    .font(.system(size: 18, weight: .bold))
            }

            VStack(alignment: .leading, spacing: 4) {
                Text(title)
                    .foregroundColor(.white)
                    .font(.system(size: 18, weight: .semibold))

                Text(subtitle)
                    .foregroundColor(.white.opacity(0.7))
                    .font(.system(size: 13))
            }

            Spacer()

            Image(systemName: "chevron.right")
                .foregroundColor(.white.opacity(0.6))
        }
        .padding()
        .background(Color.black.opacity(0.50))
        .cornerRadius(20)
        .overlay(
            RoundedRectangle(cornerRadius: 20)
                .stroke(Color.white.opacity(0.08), lineWidth: 1)
        )
    }

    // MARK: - OPEN POPUP
    private func openPopup(_ tab: IdeaTab) {
        UIImpactFeedbackGenerator(style: .light).impactOccurred()
        selectedTab = tab
        withAnimation(.spring()) {
            showDetail = true
        }
    }

    private func resetToGenerateScreen() {
        generatedIdea = nil
        showResult = false
        problem = ""
        advantage = ""
        selectedTab = nil
        showDetail = false
    }

    // MARK: - GENERATE LOGIC
    private func generate() {
        isLoading = true
        Task {
            do {
                let idea = try await AIService.shared.generateIdea(
                    problem: problem,
                    advantage: advantage
                )

                try? await Task.sleep(nanoseconds: 250_000_000)

                await MainActor.run {
                    generatedIdea = idea
                    ideaStore.save(idea)
                    isLoading = false
                    showResult = true
                }
            } catch {
                print("Generation failed:", error)
                await MainActor.run { isLoading = false }
            }
        }
    }
}
