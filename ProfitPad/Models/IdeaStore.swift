//
//  IdeaStore.swift
//  ProfitPad
//

import Foundation
import CoreData
import Combine

final class IdeaStore: ObservableObject {

    @Published var history: [Idea] = []

    private let context: NSManagedObjectContext

    init(context: NSManagedObjectContext) {
        self.context = context
        fetchHistory()
    }

    // MARK: - SAVE IDEA
    func save(_ idea: Idea) {
        let entity = IdeaEntity(context: context)
        entity.update(from: idea)

        do {
            try context.save()
            fetchHistory()        // 🔥 LIVE UPDATE
        } catch {
            print("Save ERROR:", error)
        }
    }

    // MARK: - DELETE IDEA
    func delete(_ idea: Idea) {
        let request: NSFetchRequest<IdeaEntity> = IdeaEntity.fetchRequest()
        request.predicate = NSPredicate(format: "id == %@", idea.id as CVarArg)

        if let found = try? context.fetch(request).first {
            context.delete(found)
        }

        do {
            try context.save()
            fetchHistory()        // 🔥 LIVE UPDATE
        } catch {
            print("Delete ERROR:", error)
        }
    }

    func deleteAll() {
        let request: NSFetchRequest<IdeaEntity> = IdeaEntity.fetchRequest()

        if let all = try? context.fetch(request) {
            all.forEach { context.delete($0) }
        }

        do {
            try context.save()
            fetchHistory()
        } catch {
            print("DeleteAll ERROR:", error)
        }
    }

    // MARK: - FAVORITE TOGGLE
    func toggleFavorite(_ idea: Idea) {
        let request: NSFetchRequest<IdeaEntity> = IdeaEntity.fetchRequest()
        request.predicate = NSPredicate(format: "id == %@", idea.id as CVarArg)

        guard let entity = try? context.fetch(request).first else { return }

        entity.isFavorite.toggle()

        do {
            try context.save()
            fetchHistory()        // 🔥 LIVE UPDATE
        } catch {
            print("Toggle Favorite ERROR:", error)
        }
    }

    // MARK: - FETCH
    func fetchHistory() {
        let request: NSFetchRequest<IdeaEntity> = IdeaEntity.fetchRequest()
        request.sortDescriptors = [NSSortDescriptor(key: "dateCreated", ascending: false)]

        do {
            let results = try context.fetch(request)

            DispatchQueue.main.async {
                self.history = results.map { $0.toIdea() }
            }
        } catch {
            print("Fetch ERROR:", error)
        }
    }
}
