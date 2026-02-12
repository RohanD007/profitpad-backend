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

        return Idea(
            title: title,
            problem: "",
            advantage: "",
            ideaDescription: description,
            monetization: monetizationList,
            actions: actionsList,
            platforms: platformsList,
            score: Int.random(in: 50...100),
            nextStep: extract("Next Step", from: text) ?? "Validate with 3 users"
        )
    }

    private func extract(_ label: String, from text: String) -> String? {
        if let range = text.range(of: "\(label):") {
            let after = text[range.upperBound...]
            return after.split(separator: "\n").first.map(String.init)
        }
        return nil
    }

    private func extractList(_ label: String, from text: String) -> [String] {
        if let range = text.range(of: "\(label):") {
            let after = text[range.upperBound...]
            return after
                .split(separator: "\n")
                .prefix(10)
                .map {
                    $0.replacingOccurrences(of: "-", with: "")
                        .trimmingCharacters(in: .whitespaces)
                }
        }
        return []
    }
}
