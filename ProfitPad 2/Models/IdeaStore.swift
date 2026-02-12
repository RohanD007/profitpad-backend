import Foundation
import CoreData
import Combine

class IdeaStore: ObservableObject {

    @Published var history: [Idea] = []

    private let context: NSManagedObjectContext

    init(context: NSManagedObjectContext) {
        self.context = context
        fetchHistory()
    }

    func save(_ idea: Idea) {
        let entity = IdeaEntity(context: context)
        entity.update(from: idea)
        try? context.save()
        fetchHistory()
    }

    func fetchHistory() {
        let req: NSFetchRequest<IdeaEntity> = IdeaEntity.fetchRequest()
        req.sortDescriptors = [NSSortDescriptor(key: "dateCreated", ascending: false)]

        if let result = try? context.fetch(req) {
            DispatchQueue.main.async {
                self.history = result.map { $0.toIdea() }
            }
        }
    }
}
