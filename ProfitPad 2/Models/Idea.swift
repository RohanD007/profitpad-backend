import Foundation

struct Idea: Identifiable, Hashable {

    var id: UUID
    var title: String

    // MARK: - REQUIRED by PopupCard, GenerateView, IdeaDetailView
    var ideaDescription: String       // text description
    var monetization: [String]        // list
    var actions: [String]             // list

    // MARK: - Extra fields you already use
    var problem: String
    var advantage: String
    var platforms: [String]
    var score: Int
    var nextStep: String
    var date: Date
    var isFavorite: Bool
    var isPatentSafe: Bool
    var monetizationPotential: Int

    init(
        id: UUID = UUID(),
        title: String,
        problem: String,
        advantage: String,
        ideaDescription: String,
        monetization: [String],
        actions: [String],
        platforms: [String],
        score: Int,
        nextStep: String,
        date: Date = Date(),
        isFavorite: Bool = false,
        isPatentSafe: Bool = true,
        monetizationPotential: Int = 80
    ) {
        self.id = id
        self.title = title
        self.problem = problem
        self.advantage = advantage
        self.ideaDescription = ideaDescription
        self.monetization = monetization
        self.actions = actions
        self.platforms = platforms
        self.score = score
        self.nextStep = nextStep
        self.date = date
        self.isFavorite = isFavorite
        self.isPatentSafe = isPatentSafe
        self.monetizationPotential = monetizationPotential
    }
}
