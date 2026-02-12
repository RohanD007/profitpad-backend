//
//  ContentView.swift
//  ProfitPad
//

import SwiftUI

struct ContentView: View {

    @EnvironmentObject var ideaStore: IdeaStore

    // LIVE persistent values
    @AppStorage("username") private var username: String = "ProfitPad User"
    @AppStorage("profileImageData") private var profileImageData: Data?

    @State private var selectedTab = 0

    var body: some View {

        TabView(selection: $selectedTab) {

            NavigationStack { LandingView(selectedTab: $selectedTab) }
                .tabItem {
                    Image(systemName: "house.fill")
                    Text("Home")
                }
                .tag(0)

            NavigationStack { GenerateView() }
                .tabItem {
                    Image(systemName: "sparkles")
                    Text("Generate")
                }
                .tag(1)

            NavigationStack { HistoryView() }
                .tabItem {
                    Image(systemName: "clock.fill")
                    Text("History")
                }
                .tag(2)

            // 🔥 FORCE PROFILE TO REFRESH WHENEVER NAME OR PICTURE CHANGES
            NavigationStack {
                ProfileView()
            }
            .id(username + "\(profileImageData?.count ?? 0)")
            .environmentObject(ideaStore)
            .tabItem {
                Image(systemName: "person.circle.fill")
                Text("Profile")
            }
            .tag(4)
        }
    }
}
