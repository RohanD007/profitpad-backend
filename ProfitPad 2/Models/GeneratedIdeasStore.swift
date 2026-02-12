//  GeneratedIdeasStore.swift
//  ProfitPad

import Foundation
import CoreData
import Combine

class GeneratedIdeasStore: ObservableObject {

    @Published var history: [Idea] = []

    // Save new idea into CoreData
    func save(_ idea: Idea, context: NSManagedObjectContext) {
        let entity = IdeaEntity(context: context)
        entity.update(from: idea)

        do {
            try context.save()
            fetchHistory(context: context)
        } catch {
            print("Error saving idea: \(error.localizedDescription)")
        }
    }

    // Fetch ALL history from CoreData
    func fetchHistory(context: NSManagedObjectContext) {
        let req: NSFetchRequest<IdeaEntity> = IdeaEntity.fetchRequest()
        req.sortDescriptors = [
            NSSortDescriptor(key: "dateCreated", ascending: false)
        ]

        do {
            let results = try context.fetch(req)
            DispatchQueue.main.async {
                self.history = results.map { $0.toIdea() }
            }
        } catch {
            print("Error fetching ideas: \(error.localizedDescription)")
        }
    }
}
