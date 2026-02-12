//
//  IdeaEntity+Mapping.swift
//

import CoreData

extension IdeaEntity {

    func update(from idea: Idea) {
        self.id = idea.id
        self.title = idea.title

        self.problem = idea.problem
        self.advantage = idea.advantage
        
        self.ideaDescription = idea.ideaDescription

        self.monetization = idea.monetization.joined(separator: "|")
        self.actions = idea.actions.joined(separator: "|")
        self.platforms = idea.platforms.joined(separator: "|")

        self.score = Int64(idea.score)
        self.nextStep = idea.nextStep
        self.dateCreated = idea.date
        self.isFavorite = idea.isFavorite
        self.isPatentSafe = idea.isPatentSafe
        self.potential = Int64(idea.monetizationPotential)
    }

    func toIdea() -> Idea {
        Idea(
            id: self.id ?? UUID(),
            title: self.title ?? "",
            problem: self.problem ?? "",
            advantage: self.advantage ?? "",
            ideaDescription: self.ideaDescription ?? "",
            monetization: (self.monetization ?? "").components(separatedBy: "|").filter { !$0.isEmpty },
            actions: (self.actions ?? "").components(separatedBy: "|").filter { !$0.isEmpty },
            platforms: (self.platforms ?? "").components(separatedBy: "|").filter { !$0.isEmpty },
            score: Int(self.score),
            nextStep: self.nextStep ?? "",
            date: self.dateCreated ?? Date(),
            isFavorite: self.isFavorite,
            isPatentSafe: self.isPatentSafe,
            monetizationPotential: Int(self.potential)
        )
    }
}
