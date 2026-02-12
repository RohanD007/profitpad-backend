//
//  RefineService.swift
//  ProfitPad
//

import Foundation

class RefineService {

    static let shared = RefineService()

    func parseIdea(from text: String) -> Idea {

        let title = extract("Title", from: text) ?? "New Idea"
        let description = extract("Description", from: text) ?? text

        let monetizationList = extractList("Monetization", from: text)
        let actionsList = extractList("Actions", from: text)
        let platformsList = extractList("Platforms", from: text)

        // auto tags
        let tags = ["Refined"]

        return Idea(
            title: title,
            problem: "",
            advantage: "",
            ideaDescription: description,
            monetization: monetizationList,
            actions: actionsList,
            platforms: platformsList,
            tags: tags,
            score: Int.random(in: 50...100),
            potential: Int.random(in: 90...200),
            monetizationPotential: Int.random(in: 40...98),
            nextStep: extract("Next Step", from: text) ?? "Validate with 3 users",
            date: Date(),
            isFavorite: false,
            isPatentSafe: true
        )
    }

    private func extract(_ label: String, from text: String) -> String? {
        guard let range = text.range(of: "\(label):") else { return nil }
        let after = text[range.upperBound...]
        return after.split(separator: "\n").first.map(String.init)
    }

    private func extractList(_ label: String, from text: String) -> [String] {
        guard let range = text.range(of: "\(label):") else { return [] }
        let after = text[range.upperBound...]

        return after
            .split(separator: "\n")
            .prefix(10)
            .map {
                $0.replacingOccurrences(of: "-", with: "")
                    .trimmingCharacters(in: .whitespaces)
            }
    }
}
