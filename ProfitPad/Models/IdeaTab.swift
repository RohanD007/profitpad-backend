//
//  IdeaTab.swift
//  ProfitPad
//

import Foundation

/// Represents the 3 popup sections inside an Idea.
enum IdeaTab: String, CaseIterable {
    case description
    case monetization
    case actions

    /// Title displayed in PopupCard
    var title: String {
        switch self {
        case .description:
            return "Idea Description"
        case .monetization:
            return "Monetization Potential"
        case .actions:
            return "Quick Actions"
        }
    }

    /// Converts Idea fields into clean displayable arrays
    func display(for idea: Idea) -> [String] {
        switch self {

        // DESCRIPTION TAB -------------------------------
        case .description:
            let segments = idea.ideaDescription
                .components(separatedBy: "\n")
                .map { $0.trimmingCharacters(in: .whitespacesAndNewlines) }
                .filter { !$0.isEmpty }

            return segments.isEmpty
                ? ["(No description available.)"]
                : segments

        // MONETIZATION TAB -------------------------------
        case .monetization:
            var list: [String] = []

            list.append("Revenue Score: \(idea.monetizationPotential)/100")

            if idea.monetization.isEmpty {
                list.append("(No monetization strategies available.)")
            } else {
                list.append(contentsOf: idea.monetization)
            }

            return list

        // ACTIONS TAB -----------------------------------
        case .actions:
            return idea.actions.isEmpty
                ? ["(No actions saved.)"]
                : idea.actions
        }
    }
}
