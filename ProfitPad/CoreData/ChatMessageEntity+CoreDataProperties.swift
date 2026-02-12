//
//  ChatMessageEntity+CoreDataProperties.swift
//  ProfitPad
//

import Foundation
import CoreData

extension ChatMessageEntity {

    @nonobjc public class func fetchRequest() -> NSFetchRequest<ChatMessageEntity> {
        return NSFetchRequest<ChatMessageEntity>(entityName: "ChatMessageEntity")
    }

    @NSManaged public var id: UUID?
    @NSManaged public var ideaID: UUID?
    @NSManaged public var text: String?
    @NSManaged public var isUser: Bool
    @NSManaged public var timestamp: Date?
}

extension ChatMessageEntity: Identifiable { }
