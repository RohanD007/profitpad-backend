//
//  IdeaChatMessage.swift
//  ProfitPad
//
//  Created by Rohan  Dengle on 11/24/25.
//


import Foundation

struct IdeaChatLine: Identifiable, Codable, Equatable {
    let id: UUID
    let text: String
    let isUser: Bool
    let timestamp: Date

    init(id: UUID = UUID(), text: String, isUser: Bool, timestamp: Date = Date()) {
        self.id = id
        self.text = text
        self.isUser = isUser
        self.timestamp = timestamp
    }
}
