//
//  Idea.swift
//  ProfitPad
//

import Foundation

struct Idea: Identifiable, Codable, Equatable {

    var id: UUID
    var title: String
    var problem: String
    var advantage: String
    var ideaDescription: String

    // Transformable arrays stored as joined Strings in CoreData
    var monetization: [String]
    var actions: [String]
    var platforms: [String]
    var tags: [String]

    // Integers — MUST MATCH COREDATA
    var score: Int                 // Int16
    var potential: Int             // Int64
    var monetizationPotential: Int // Int16

    var nextStep: String
    var date: Date
    var isFavorite: Bool
    var isPatentSafe: Bool

    init(
        id: UUID = UUID(),
        title: String,
        problem: String,
        advantage: String,
        ideaDescription: String,
        monetization: [String],
        actions: [String],
        platforms: [String],
        tags: [String] = [],
        score: Int,
        potential: Int,
        monetetizationPotential: Int? = nil,  // backwards tolerance
        monetizationPotential: Int,
        nextStep: String,
        date: Date,
        isFavorite: Bool = false,
        isPatentSafe: Bool
    ) {
        self.id = id
        self.title = title
        self.problem = problem
        self.advantage = advantage
        self.ideaDescription = ideaDescription

        self.monetization = monetization
        self.actions = actions
        self.platforms = platforms
        self.tags = tags

        self.score = score
        self.potential = potential
        self.monetizationPotential = monetizationPotential

        self.nextStep = nextStep
        self.date = date
        self.isFavorite = isFavorite
        self.isPatentSafe = isPatentSafe
    }
}
