import SwiftUI
import CoreData

@main
struct ProfitPadApp: App {
    @StateObject private var ideaStore = IdeaStore(context: Persistence.shared.container.viewContext)

    var body: some Scene {
        WindowGroup {
            NavigationStack {        // REQUIRED for ChatWithIdea navigation
                ContentView()
                    .environmentObject(ideaStore)
            }
        }
    }
}
