import SwiftUI

struct HistoryView: View {

    @EnvironmentObject var ideaStore: IdeaStore

    @State private var selectedIdea: Idea? = nil
    @State private var selectedTab: IdeaTab? = nil
    @State private var showPopup = false

    var body: some View {

        ZStack {

            LinearGradient(colors: [.black, .purple.opacity(0.3)],
                           startPoint: .top,
                           endPoint: .bottom)
                .ignoresSafeArea()

            VStack(alignment: .leading) {

                // HEADER
                VStack(alignment: .leading, spacing: 2) {
                    Text("ProfitPad")
                        .font(.system(size: 28, weight: .bold))
                        .foregroundStyle(
                            LinearGradient(colors: [.pink, .orange],
                                           startPoint: .leading,
                                           endPoint: .trailing)
                        )

                    Text("Idea History")
                        .font(.system(size: 34, weight: .bold))
                        .foregroundColor(.white)
                }
                .padding(.horizontal)
                .padding(.top, 10)

                ScrollView {
                    VStack(spacing: 16) {
                        ForEach(ideaStore.history) { idea in
                            Button {
                                selectedIdea = idea
                            } label: {
                                VStack(alignment: .leading) {
                                    Text(idea.title)
                                        .font(.headline)
                                        .foregroundColor(.white)

                                    Text(idea.date.formatted(date: .abbreviated, time: .shortened))
                                        .foregroundColor(.gray)
                                }
                                .padding()
                                .frame(maxWidth: .infinity, alignment: .leading)
                                .background(Color.white.opacity(0.08))
                                .cornerRadius(16)
                            }
                            .padding(.horizontal)
                        }
                    }
                    .padding(.bottom, 120)
                }
            }

            // POPUP SELECTOR
            if let idea = selectedIdea {
                BlurView(style: .systemUltraThinMaterialDark)
                    .ignoresSafeArea()
                    .onTapGesture { selectedIdea = nil }

                VStack(spacing: 16) {

                    Text(idea.title)
                        .font(.title2.bold())
                        .foregroundColor(.white)
                        .padding(.bottom, 6)

                    TabButton(
                        title: "Idea Description",
                        subtitle: "Explore the concept",
                        icon: "lightbulb.fill",
                        color: .yellow
                    ) {
                        selectedTab = .description
                        showPopup = true
                    }

                    TabButton(
                        title: "Monetization Strategy",
                        subtitle: "View revenue models",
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
                }
                .padding()
            }
        }

        // POPUP CARD
        .overlay(
            Group {
                if showPopup, let idea = selectedIdea, let tab = selectedTab {
                    PopupCard(tab: tab, idea: idea, isShowing: $showPopup)
                }
            }
        )
    }
}
