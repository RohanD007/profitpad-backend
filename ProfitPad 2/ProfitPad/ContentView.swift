import SwiftUI

struct ContentView: View {

    @EnvironmentObject var ideaStore: IdeaStore

    var body: some View {
        ZStack {
            // LIVE BACKGROUND — APPEARS UNDER ALL TABS
            LinearGradient(colors: [.black, .purple.opacity(0.4)],
                           startPoint: .top,
                           endPoint: .bottom)
                .ignoresSafeArea()

            TabView {
                NavigationStack { LandingView() }
                    .tabItem {
                        Image(systemName: "house.fill")
                        Text("Home")
                    }

                NavigationStack { GenerateView() }
                    .tabItem {
                        Image(systemName: "sparkles")
                        Text("Generate")
                    }

                NavigationStack { HistoryView() }
                    .tabItem {
                        Image(systemName: "clock.fill")
                        Text("History")
                    }

                NavigationStack { ChatbotView() }
                    .tabItem {
                        Image(systemName: "bubble.left.and.bubble.right.fill")
                        Text("Chat")
                    }

                NavigationStack { ProfileView() }
                    .tabItem {
                        Image(systemName: "person.circle.fill")
                        Text("Profile")
                    }
            }
        }
    }
}
