//
//  ProfitPadApp.swift
//  ProfitPad
//

import SwiftUI
import CoreData

@main
struct ProfitPadApp: App {

    // Core Data stack (NOT an ObservableObject)
    let persistence = Persistence.shared

    // IdeaStore IS an ObservableObject → must be wrapped
    @StateObject private var ideaStore = IdeaStore(context: Persistence.shared.container.viewContext)

    var body: some Scene {
        WindowGroup {
            ContentView()
                .environment(\.managedObjectContext, persistence.container.viewContext)
                .environmentObject(ideaStore)
        }
    }
}
