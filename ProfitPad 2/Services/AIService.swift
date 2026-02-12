import Foundation

class AIService {

    static let shared = AIService()

    func generateIdea(problem: String, advantage: String) async -> Idea {

        let title = makeTitle(from: problem, advantage: advantage)
        let ideaDescription = makeIdeaDescription(problem: problem, advantage: advantage)
        let monetization = makeMonetization()
        let actions = makeActions()
        let platforms = makePlatforms()
        let nextStep = makeNextStep()

        let score = Int.random(in: 70...95)
        let monetizationPotential = Int.random(in: 70...100)

        // SWIFT 6 SAFE INITIALIZATION (runs on MainActor)
        return await MainActor.run {
            Idea(
                title: title,
                problem: problem,
                advantage: advantage,
                ideaDescription: ideaDescription,
                monetization: monetization,
                actions: actions,
                platforms: platforms,
                score: score,
                nextStep: nextStep,
                date: Date(),
                isFavorite: false,
                isPatentSafe: true,
                monetizationPotential: monetizationPotential
            )
        }
    }

    private func makeIdeaDescription(problem: String, advantage: String) -> String {
        """
        A practical micro-business that solves: \(problem).

        Your unique advantage: \(advantage).

        This idea avoids complex or patented technology and focuses on simple execution.
        """
    }

    private func makeTitle(from problem: String, advantage: String) -> String {
        let cleaned = problem.capitalized
        return cleaned.isEmpty ? "Micro-Business Idea" : cleaned
    }

    private func makeMonetization() -> [String] {
        [
            "Subscriptions",
            "One-Time Purchases",
            "Community Memberships",
            "Simple Automation Tool Upgrades"
        ]
    }

    private func makeActions() -> [String] {
        [
            "Create a landing page",
            "Validate demand in niche communities",
            "Build a simple MVP using no-code tools",
            "Collect feedback and refine"
        ]
    }

    private func makePlatforms() -> [String] {
        ["iOS", "Android", "Web App", "Chrome Extension"]
    }

    private func makeNextStep() -> String {
        "Build a simple MVP and share it with 10 early users."
    }
}
