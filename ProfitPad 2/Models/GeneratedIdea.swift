import Foundation

struct GeneratedIdea: Identifiable, Hashable {
    let id: UUID
    let title: String
    let description: String
    let monetization: String
    let actions: [String]
    let isPatentSafe: Bool
    let monetizationPotential: Int

    init(
        id: UUID = UUID(),
        title: String,
        description: String,
        monetization: String,
        actions: [String],
        isPatentSafe: Bool,
        monetizationPotential: Int
    ) {
        self.id = id
        self.title = title
        self.description = description
        self.monetization = monetization
        self.actions = actions
        self.isPatentSafe = isPatentSafe
        self.monetizationPotential = monetizationPotential
    }
}

extension GeneratedIdea {
    func withPatentFlag(_ safe: Bool) -> GeneratedIdea {
        GeneratedIdea(
            id: self.id,
            title: self.title,
            description: self.description,
            monetization: self.monetization,
            actions: self.actions,
            isPatentSafe: safe,
            monetizationPotential: self.monetizationPotential
        )
    }
}
