import SwiftUI

struct GenerateView: View {

    @EnvironmentObject var ideaStore: IdeaStore
    @Environment(\.managedObjectContext) private var context

    @State private var problem = ""
    @State private var advantage = ""
    @State private var generatedIdea: Idea? = nil

    @State private var showPopup = false
    @State private var selectedTab: IdeaTab? = nil
    @State private var isLoading = false

    var body: some View {
        ZStack {

            LinearGradient(colors: [.black, .purple.opacity(0.2)],
                           startPoint: .top,
                           endPoint: .bottom)
                .ignoresSafeArea()

            ScrollView {
                VStack(spacing: 20) {

                    Text("Generate Your Idea")
                        .font(.system(size: 32, weight: .bold))
                        .foregroundColor(.white)
                        .padding(.top, 20)

                    // ---- ALWAYS SHOW INPUT FIELDS ----
                    InputCard(title: "Problem", text: $problem)
                    InputCard(title: "Your Advantage", text: $advantage)

                    GradientButton(title: isLoading ? "Generating…" : "Generate") {
                        generate()
                    }
                    .disabled(problem.isEmpty || advantage.isEmpty || isLoading)

                    // ---- IDEA OUTPUT ----
                    if let idea = generatedIdea {

                        Text(idea.title)
                            .font(.system(size: 28, weight: .bold))
                            .foregroundColor(.white)

                        TabButton(
                            title: "Idea Description",
                            subtitle: "Explore the full concept",
                            icon: "lightbulb.fill",
                            color: .yellow
                        ) {
                            selectedTab = .description
                            showPopup = true
                        }

                        TabButton(
                            title: "Monetization Strategy",
                            subtitle: "Revenue models",
                            icon: "chart.bar.fill",
                            color: .green
                        ) {
                            selectedTab = .monetization
                            showPopup = true
                        }

                        TabButton(
                            title: "Quick Actions",
                            subtitle: "Steps to start today",
                            icon: "bolt.fill",
                            color: .blue
                        ) {
                            selectedTab = .actions
                            showPopup = true
                        }

                        Text(idea.isPatentSafe ? "Not Patented — Safe ✔" :
                                "Potential Patent Conflict ✘")
                            .foregroundColor(idea.isPatentSafe ? .green : .red)
                            .font(.headline)
                    }
                }
                .padding()
            }
        }
        .overlay(
            Group {
                if showPopup, let idea = generatedIdea, let tab = selectedTab {
                    PopupCard(tab: tab, idea: idea, isShowing: $showPopup)
                }
            }
        )
    }

    func generate() {
        isLoading = true
        generatedIdea = nil   // IMPORTANT FIX

        Task {
            let idea = await AIService.shared.generateIdea(problem: problem,
                                                           advantage: advantage)

            await MainActor.run {
                self.generatedIdea = idea
                ideaStore.save(idea)
                isLoading = false
            }
        }
    }
}
