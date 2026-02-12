import Foundation

struct GeneratedIdea: Identifiable, Hashable {
    let id: UUID
    let title: String
    let description: String
    let monetization: String       // <-- correct spelling
    let actions: [String]
    let isPatentSafe: Bool
    let monetizationPotential: Int

    init(
        id: UUID = UUID(),
        title: String,
        description: String,
        monetization: String,      // <-- corrected label
        actions: [String],
        isPatentSafe: Bool,
        monetizationPotential: Int
    ) {
        self.id = id
        self.title = title
        self.description = description
        self.monetization = monetization   // <-- corrected property
        self.actions = actions
        self.isPatentSafe = isPatentSafe
        self.monetizationPotential = monetizationPotential
    }
}

extension GeneratedIdea {
    func withPatentFlag(_ safe: Bool) -> GeneratedIdea {
        GeneratedIdea(
            id: id,
            title: title,
            description: description,
            monetization: monetization,   // <-- correct spelling
            actions: actions,
            isPatentSafe: safe,
            monetizationPotential: monetizationPotential
        )
    }
}
