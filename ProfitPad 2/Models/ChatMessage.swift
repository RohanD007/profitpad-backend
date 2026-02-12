//  ChatMessage.swift
//  ProfitPad

import Foundation

struct ChatMessage: Identifiable, Hashable {
    let id = UUID()
    let text: String
    let isUser: Bool        // true = user message, false = AI message
}
