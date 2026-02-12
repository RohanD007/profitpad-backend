//  IdeaTab.swift
//  ProfitPad

import Foundation

enum IdeaTab: String {
    case description
    case monetization
    case actions

    var title: String {
        switch self {
        case .description: return "Idea Description"
        case .monetization: return "Monetization Strategy"
        case .actions: return "Quick Actions"
        }
    }
}
