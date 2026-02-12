import CoreData
import SwiftUI
import Combine

final class ChatHistoryStore: ObservableObject {

    @Published var reloadFlag = false   // ✅ makes ObservableObject valid

    private let context: NSManagedObjectContext

    init(context: NSManagedObjectContext) {
        self.context = context
    }

    // SAVE MESSAGE
    func saveMessage(_ message: ChatMessage, for ideaID: UUID) {
        let entity = ChatMessageEntity(context: context)
        entity.id = message.id
        entity.ideaID = ideaID
        entity.text = message.text
        entity.isUser = message.isUser
        entity.timestamp = message.timestamp

        do {
            try context.save()
            reloadFlag.toggle()   // optional
        } catch {
            print("❌ ChatHistoryStore Save Error:", error)
        }
    }

    // LOAD MESSAGES
    func loadMessages(for ideaID: UUID) -> [ChatMessage] {
        let req = ChatMessageEntity.fetchRequest()
        req.predicate = NSPredicate(format: "ideaID == %@", ideaID as CVarArg)
        req.sortDescriptors = [NSSortDescriptor(key: "timestamp", ascending: true)]

        do {
            let result = try context.fetch(req)
            return result.map { $0.toChatMessage() }
        } catch {
            print("❌ ChatHistoryStore Load Error:", error)
            return []
        }
    }

    // DELETE MESSAGE
    func deleteMessage(_ id: UUID) {
        let req = ChatMessageEntity.fetchRequest()
        req.predicate = NSPredicate(format: "id == %@", id as CVarArg)

        if let obj = try? context.fetch(req).first {
            context.delete(obj)
            try? context.save()
            reloadFlag.toggle()   // optional
        }
    }
}

// MARK: - Entity → Model Conversion
extension ChatMessageEntity {
    func toChatMessage() -> ChatMessage {
        ChatMessage(
            id: self.id ?? UUID(),
            text: self.text ?? "",
            isUser: self.isUser,
            timestamp: self.timestamp ?? Date()
        )
    }
}
