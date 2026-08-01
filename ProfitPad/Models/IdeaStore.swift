//
//  IdeaStore.swift
//  ProfitPad
//

import Foundation
import CoreData
import Combine
import UIKit

// =========================================================
// MARK: - Founder Profile (UserDefaults; no CoreData changes)
// =========================================================

struct FounderProfile: Codable, Equatable {
    var name: String
    var skills: [String]
    var constraints: [String]
    var preferredPlatforms: [String]
    var riskTolerance: Int
    var timePerDayMinutes: Int
    var goal: String

    static let `default` = FounderProfile(
        name: "",
        skills: [],
        constraints: [],
        preferredPlatforms: [],
        riskTolerance: 3,
        timePerDayMinutes: 60,
        goal: "Validate and monetize fast"
    )
}

// =========================================================
// MARK: - Execution Tracking (UserDefaults; per-idea)
// =========================================================

struct ExecutionItem: Codable, Identifiable, Equatable {
    var id: UUID = UUID()
    var text: String
    var isDone: Bool = false
}

@MainActor
final class IdeaStore: ObservableObject {

    @Published var history: [Idea] = []

    /// The ONE idea the founder has committed to building — the heart of the
    /// daily habit. Home turns into this idea's build home while it's set.
    @Published var committedIdeaID: UUID?

    private let committedKey = "committed_idea_id"

    /// The committed idea resolved from history (nil if none / deleted).
    var committedIdea: Idea? {
        guard let id = committedIdeaID else { return nil }
        return history.first(where: { $0.id == id })
    }

    /// The live store instance, so non-View code (e.g. LoginView) can trigger a
    /// cloud sync right after authentication.
    static weak var activeStore: IdeaStore?

    private let context: NSManagedObjectContext
    private var cancellables = Set<AnyCancellable>()
    /// Ideas whose poster is mid-regeneration, so we never kick off two at once.
    private var regeneratingPosters: Set<UUID> = []

    init(context: NSManagedObjectContext) {
        self.context = context
        Self.activeStore = self
        if let s = UserDefaults.standard.string(forKey: committedKey), let id = UUID(uuidString: s) {
            committedIdeaID = id
        }
        fetchHistory()
        // Backfill the activity calendar with existing ideas' creation dates.
        ActivityLog.shared.seedCreated(from: history.map { (id: $0.id, title: $0.title, date: $0.date) })
        ActivityLog.shared.reconcile(validIDs: Set(history.map { $0.id }))

        // Whenever a landing page is queued to change (from chat, on ANY screen),
        // rebuild that idea's poster snapshot centrally so History, the result
        // screen, and the saved record all reflect the new design — never the old.
        NotificationCenter.default.publisher(for: .romiiaLandingChanged)
            .compactMap { $0.object as? UUID }
            .sink { [weak self] id in
                Task { @MainActor in self?.regeneratePoster(for: id) }
            }
            .store(in: &cancellables)
    }

    /// Regenerates the landing page (honoring any pending change) and re-snapshots
    /// it into the idea's poster, then persists it so every screen shows the NEW
    /// site. Shows a "generating" state instantly by clearing the old poster first.
    func regeneratePoster(for id: UUID) {
        guard !regeneratingPosters.contains(id) else { return }
        guard var idea = history.first(where: { $0.id == id }) else { return }
        regeneratingPosters.insert(id)

        // Remember the current poster so we can put it back if regeneration fails —
        // never leave the user stuck on an endless "generating…" spinner.
        let previousFrames = idea.posterImagesBase64
        let previousSingle = idea.posterPNGBase64

        // Clear the stale snapshot immediately → the poster shows "generating…"
        // so the change is obviously in progress instead of looking unchanged.
        idea.posterImagesBase64 = nil
        idea.posterPNGBase64 = nil
        save(idea)
        NotificationCenter.default.post(name: .romiiaPosterUpdated, object: idea)

        Task { @MainActor in
            defer { regeneratingPosters.remove(id) }

            // Regenerate the page (with the requested change). On ANY failure, put
            // the previous poster back — no template, no permanent spinner.
            guard let html = try? await LandingPageStore.shared.html(for: idea) else {
                restorePoster(id: id, frames: previousFrames, single: previousSingle); return
            }
            let renderer = WebSnapshotRenderer()
            guard let image = await renderer.render(html: html, size: CGSize(width: 390, height: 844)),
                  let data = image.pngData() else {
                restorePoster(id: id, frames: previousFrames, single: previousSingle); return
            }
            var updated = history.first(where: { $0.id == id }) ?? idea
            updated.posterImagesBase64 = [data.base64EncodedString()]
            updated.posterPNGBase64 = nil
            save(updated)
            NotificationCenter.default.post(name: .romiiaPosterUpdated, object: updated)
        }
    }

    /// Puts a previous poster back if regeneration failed, so the card never gets
    /// stuck on an endless "generating…" spinner.
    private func restorePoster(id: UUID, frames: [String]?, single: String?) {
        guard var back = history.first(where: { $0.id == id }) else { return }
        back.posterImagesBase64 = frames
        back.posterPNGBase64 = single
        save(back)
        NotificationCenter.default.post(name: .romiiaPosterUpdated, object: back)
    }

    // =========================================================
    // MARK: - UPSERT SAVE
    // =========================================================
    func save(_ idea: Idea) {
        let request: NSFetchRequest<IdeaEntity> = IdeaEntity.fetchRequest()
        request.predicate = NSPredicate(format: "id == %@", idea.id as CVarArg)
        request.fetchLimit = 1

        let entity: IdeaEntity
        let isNew: Bool
        if let existing = try? context.fetch(request).first {
            entity = existing
            isNew = false
        } else {
            entity = IdeaEntity(context: context)
            isNew = true
        }

        entity.update(from: idea)

        do {
            try context.save()
            fetchHistory()
            // Record activity for the calendar (new idea vs. an edit to an existing one).
            if isNew { ActivityLog.shared.logCreated(id: idea.id, title: idea.title) }
            else { ActivityLog.shared.logEdited(id: idea.id, title: idea.title) }
        } catch {
            print("Save ERROR:", error)
        }

        // Sync to the user's account so ideas carry over to any device they
        // sign in on. RLS keeps each user's ideas private to them.
        Task {
            await CloudIdeaService.shared.saveToCloud(idea)
        }
    }

    // =========================================================
    // MARK: - UPDATE EXISTING IDEA
    // =========================================================
    func updateIdea(_ updatedIdea: Idea) {
        save(updatedIdea)
    }

    // MARK: - DELETE IDEA
    func deleteByID(_ id: UUID) {
        let request: NSFetchRequest<IdeaEntity> = IdeaEntity.fetchRequest()
        request.predicate = NSPredicate(format: "id == %@", id as CVarArg)
        request.fetchLimit = 1

        if let found = try? context.fetch(request).first {
            context.delete(found)
        }

        removeExecutionData(for: id)

        // Cancel any scheduled reminders for this idea so we never notify the user
        // about an idea that no longer exists.
        Task { @MainActor in NotificationManager.shared.cancelReminder(ideaID: id) }

        do {
            try context.save()
            fetchHistory()
        } catch {
            print("DeleteByID ERROR:", error)
        }

        Task {
            await CloudIdeaService.shared.deleteIdea(id)
        }
    }

    /// Pulls the signed-in account's ideas down so they appear on this device,
    /// then pushes up anything that exists ONLY here. That second half matters
    /// because of a real bug that used to make saveToCloud() fail completely
    /// silently (see AuthManager.unlockEncryption): ideas created while that
    /// was happening saved fine locally but never once reached the cloud, and
    /// simply signing out and back in didn't retry them — they'd sit stuck on
    /// this one device forever with no error and no indication anything was
    /// wrong. Now, every successful sync also sweeps local history for
    /// anything the cloud doesn't have yet and uploads it, so ideas from a
    /// device that WAS broken catch up automatically as soon as it's fixed,
    /// instead of requiring each one to be manually re-edited to retry.
    func syncFromCloud() async {
        let cloudIdeas = await CloudIdeaService.shared.fetchIdeas()
        let cloudIDs = Set(cloudIdeas.map(\.id))

        for idea in cloudIdeas {
            let request: NSFetchRequest<IdeaEntity> = IdeaEntity.fetchRequest()
            request.predicate = NSPredicate(format: "id == %@", idea.id as CVarArg)
            request.fetchLimit = 1

            let entity: IdeaEntity
            if let existing = try? context.fetch(request).first {
                entity = existing
            } else {
                entity = IdeaEntity(context: context)
            }

            entity.update(from: idea)
        }

        do {
            try context.save()
            fetchHistory()
        } catch {
            print("syncFromCloud ERROR:", error)
        }

        // Push up anything local-only. saveToCloud() itself no-ops safely if
        // encryption still isn't unlocked, so this is harmless to call even
        // when the underlying key problem isn't actually fixed yet.
        let localOnly = history.filter { !cloudIDs.contains($0.id) }
        for idea in localOnly {
            await CloudIdeaService.shared.saveToCloud(idea)
        }
    }

    func delete(_ idea: Idea) {
        deleteByID(idea.id)
    }

    func deleteAll() {
        let ids = history.map(\.id)

        let request: NSFetchRequest<IdeaEntity> = IdeaEntity.fetchRequest()
        if let all = try? context.fetch(request) {
            all.forEach { context.delete($0) }
        }

        clearAllExecutionData()

        // Cancel reminders for every removed idea.
        let removedIDs = ids
        Task { @MainActor in
            for id in removedIDs { NotificationManager.shared.cancelReminder(ideaID: id) }
        }

        do {
            try context.save()
            fetchHistory()
        } catch {
            print("DeleteAll ERROR:", error)
        }

        Task {
            for id in ids {
                await CloudIdeaService.shared.deleteIdea(id)
            }
        }
    }

    /// Clears the per-idea AI caches (cost, insights/breakdown, score explanation)
    /// so they REGENERATE accurately after the idea's content is edited — "locked"
    /// otherwise, but refreshed when something actually changes. The landing page
    /// rebuilds via its own change hook.
    func invalidateGeneratedContent(for id: UUID) {
        let suffix = LocalizationManager.cacheKeySuffix
        let d = UserDefaults.standard
        d.removeObject(forKey: "capitalPlan_v3_\(id.uuidString)\(suffix)")
        d.removeObject(forKey: "scoreExplain_v11_\(id.uuidString)\(suffix)")
        DiskBlobStore.remove(namespace: "CapitalPlan", key: "capitalPlan_v3_\(id.uuidString)\(suffix)")
        DiskBlobStore.remove(namespace: "ScoreExplain", key: "scoreExplain_v11_\(id.uuidString)\(suffix)")
        IdeaDeepDiveStore.shared.clear(id)   // clears deep-dive memory + disk (current language)
    }

    // =========================================================
    // MARK: - COMMIT TO BUILD (the daily-habit anchor)
    // =========================================================

    /// Makes this idea the founder's one active venture. Home becomes its build
    /// home and we snapshot its score as the baseline for the "climbing" story.
    func commitToBuild(_ idea: Idea) {
        committedIdeaID = idea.id
        UserDefaults.standard.set(idea.id.uuidString, forKey: committedKey)
        VentureProgress.shared.commit(id: idea.id, overall: idea.overall)
        // Point the daily nudge at the committed idea.
        Task { @MainActor in
            NotificationManager.shared.scheduleDailyReminder(
                ideaID: idea.id, ideaTitle: idea.title, nextStep: idea.nextStep, hour: 9)
        }
    }

    /// Stops building (keeps the idea, just clears the commitment).
    func clearCommitment() {
        committedIdeaID = nil
        UserDefaults.standard.removeObject(forKey: committedKey)
    }

    func toggleFavorite(_ idea: Idea) {
        let request: NSFetchRequest<IdeaEntity> = IdeaEntity.fetchRequest()
        request.predicate = NSPredicate(format: "id == %@", idea.id as CVarArg)
        request.fetchLimit = 1

        guard let entity = try? context.fetch(request).first else { return }

        entity.isFavorite.toggle()

        do {
            try context.save()
            fetchHistory()
        } catch {
            print("Toggle Favorite ERROR:", error)
        }

        Task {
            await CloudIdeaService.shared.updateFavorite(
                ideaID: idea.id,
                isFavorite: entity.isFavorite
            )
        }
    }

    func cachedIdea(problem: String, advantage: String) -> Idea? {
        let p = problem.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()
        let a = advantage.trimmingCharacters(in: .whitespacesAndNewlines).lowercased()

        return history.first {
            $0.problem.trimmingCharacters(in: .whitespacesAndNewlines).lowercased() == p &&
            $0.advantage.trimmingCharacters(in: .whitespacesAndNewlines).lowercased() == a
        }
    }

    // MARK: - FETCH
    func fetchHistory() {
        let request: NSFetchRequest<IdeaEntity> = IdeaEntity.fetchRequest()
        request.sortDescriptors = [NSSortDescriptor(key: "dateCreated", ascending: false)]

        do {
            let results = try context.fetch(request)
            self.history = results.map { $0.toIdea() }
            // If the committed idea was deleted, drop the commitment so Home
            // never points at a venture that no longer exists.
            if let id = committedIdeaID, !history.contains(where: { $0.id == id }) {
                clearCommitment()
            }
        } catch {
            print("Fetch ERROR:", error)
        }
    }
}

// =========================================================
// MARK: - Founder + Execution
// =========================================================

extension IdeaStore {

    private var founderKey: String { "profitpad_founder_profile_v1" }

    var founderProfile: FounderProfile {
        get {
            guard let data = DiskBlobStore.load(namespace: "IdeaStore", key: founderKey),
                  let decoded = try? JSONDecoder().decode(FounderProfile.self, from: data)
            else { return .default }
            return decoded
        }
        set {
            if let data = try? JSONEncoder().encode(newValue) {
                DiskBlobStore.save(data, namespace: "IdeaStore", key: founderKey)
                objectWillChange.send()
            }
        }
    }

    /// True once the founder has filled in at least something meaningful.
    var hasFounderProfile: Bool {
        let p = founderProfile
        return !p.skills.isEmpty || !p.goal.isEmpty || !p.constraints.isEmpty || !p.name.isEmpty
    }

    /// The founder profile as JSON (for cloud sync tied to the account), or nil
    /// if nothing meaningful has been filled in yet.
    func founderProfileJSON() -> String? {
        guard hasFounderProfile, let data = try? JSONEncoder().encode(founderProfile) else { return nil }
        return String(data: data, encoding: .utf8)
    }

    /// Applies a cloud-synced founder profile JSON to local storage, so a fresh
    /// install signed in with the same account is recognized automatically.
    func applyFounderProfileJSON(_ json: String) {
        guard let data = json.data(using: .utf8),
              let p = try? JSONDecoder().decode(FounderProfile.self, from: data) else { return }
        founderProfile = p
    }

    /// A short note on how far the founder has gotten on an idea's build plan,
    /// so the coach can reference real progress and give the right next move.
    func coachProgressContext(for ideaID: UUID) -> String {
        let items = executionItems(for: ideaID)
        guard !items.isEmpty else { return "" }
        let done = items.filter { $0.isDone }
        var s = "Build plan progress: \(done.count) of \(items.count) steps done."
        if let next = items.first(where: { !$0.isDone }) { s += " Their next undone step: \"\(next.text)\"." }
        if !done.isEmpty { s += " Already completed: " + done.prefix(4).map { $0.text }.joined(separator: "; ") + "." }
        return s
    }

    /// Builds a context string about the founder for idea generation — their
    /// profile PLUS what they've favorited (so ideas keep getting more "them").
    func founderPromptContext() -> String {
        let p = founderProfile
        var lines: [String] = []
        if !p.name.isEmpty {
            lines.append("Name: \(p.name) — use this name EXACTLY as written. NEVER invent, add, complete, or guess a last name, surname, initial, or any additional name. If only a first name is given, use ONLY that (including in email signatures, greetings and sign-offs, e.g. sign as \"\(p.name)\").")
        }
        if !p.skills.isEmpty { lines.append("Skills/strengths: \(p.skills.joined(separator: ", "))") }
        if p.timePerDayMinutes > 0 { lines.append("Time available: about \(p.timePerDayMinutes) minutes/day") }
        lines.append("Risk tolerance: \(p.riskTolerance)/5 (1 = very cautious, 5 = bold)")
        if !p.constraints.isEmpty { lines.append("Constraints (budget, tools, etc.): \(p.constraints.joined(separator: ", "))") }
        if !p.preferredPlatforms.isEmpty { lines.append("Prefers building for: \(p.preferredPlatforms.joined(separator: ", "))") }
        if !p.goal.isEmpty { lines.append("Goal: \(p.goal)") }

        let favs = history.filter { $0.isFavorite }
        if !favs.isEmpty {
            let names = favs.prefix(5).map { $0.title }.joined(separator: "; ")
            let tags = Array(Set(favs.flatMap { $0.tags })).prefix(8).joined(separator: ", ")
            lines.append("They've favorited ideas like: \(names). Recurring themes: \(tags). Lean toward this taste and ambition level.")
        }
        return lines.joined(separator: "\n")
    }

    /// A 0–100 "made for you" score comparing an idea to the founder's profile,
    /// plus a short reason. Pure local logic — instant, no AI call.
    func founderFit(for idea: Idea) -> (score: Int, reason: String) {
        let p = founderProfile
        let hay = (idea.title + " " + idea.tagline + " " + idea.ideaDescription + " "
                   + idea.tags.joined(separator: " ") + " " + idea.actions.joined(separator: " ")
                   + " " + idea.problem + " " + idea.advantage).lowercased()

        var score = 55
        var reasons: [String] = []

        let matchedSkills = p.skills.filter { hay.contains($0.lowercased()) }
        if !matchedSkills.isEmpty {
            score += min(20, matchedSkills.count * 8)
            reasons.append("plays to your " + matchedSkills.prefix(2).joined(separator: " & ").lowercased())
        }

        let matchedPlatforms = p.preferredPlatforms.filter { pref in
            let key = pref.lowercased().replacingOccurrences(of: " app", with: "")
            return idea.platforms.contains { $0.lowercased().contains(key) }
        }
        if !matchedPlatforms.isEmpty {
            score += 8
            reasons.append("builds for " + matchedPlatforms[0].lowercased())
        }

        let constrained = !p.constraints.isEmpty || p.timePerDayMinutes <= 30
        if constrained {
            if idea.potential >= 70 { score += 10; reasons.append("is low-lift for your constraints") }
            else if idea.potential <= 45 { score -= 10 }
        }

        let goalLower = p.goal.lowercased()
        let moneyKeys = ["income", "monetize", "salary", "1,000", "1000", "customers", "sell", "passive"]
        if moneyKeys.contains(where: { goalLower.contains($0) }), idea.monetizationPotential >= 70 {
            score += 8
            reasons.append("has a strong money path")
        }

        score = max(20, min(99, score))

        let reason: String
        if reasons.isEmpty {
            reason = hasFounderProfile ? "A solid all-round fit for you." : "Fill in your Founder Profile to personalize this."
        } else {
            reason = "Fits because it " + reasons.prefix(2).joined(separator: ", and ") + "."
        }
        return (score, reason)
    }

    // MARK: - Portfolio verdict (which ideas to back)

    /// A composite verdict across score, founder-fit and logged demand signals.
    /// Returns a short label + a hex color. Pure local logic.
    func portfolioVerdict(for idea: Idea) -> (label: String, colorHex: String) {
        let base = Double(idea.score + idea.potential + idea.monetizationPotential) / 3.0
        let fit = Double(founderFit(for: idea).score)
        let signalPct = Double(min(demandSignals(for: idea.id), 20)) / 20.0 * 100.0
        let composite = base * 0.5 + fit * 0.3 + signalPct * 0.2
        switch composite {
        case 72...:      return ("Double down", "#43E97B")
        case 52..<72:    return ("Keep testing", "#FFB000")
        default:         return ("Park it", "#FF6B6B")
        }
    }

    // MARK: - Demand signals (local proof-of-demand counter, per idea)

    private func demandKey(_ id: UUID) -> String { "demand_signals_\(id.uuidString)" }

    func demandSignals(for id: UUID) -> Int {
        UserDefaults.standard.integer(forKey: demandKey(id))
    }

    func addDemandSignal(for id: UUID) {
        UserDefaults.standard.set(demandSignals(for: id) + 1, forKey: demandKey(id))
        objectWillChange.send()
    }

    func resetDemandSignals(for id: UUID) {
        UserDefaults.standard.removeObject(forKey: demandKey(id))
        objectWillChange.send()
    }

    private var execItemsKey: String { "profitpad_exec_items_v1" }

    private func loadExecMap() -> [UUID: [ExecutionItem]] {
        guard let data = DiskBlobStore.load(namespace: "IdeaStore", key: execItemsKey),
              let decoded = try? JSONDecoder().decode([UUID: [ExecutionItem]].self, from: data)
        else { return [:] }
        return decoded
    }

    private func saveExecMap(_ map: [UUID: [ExecutionItem]]) {
        if let data = try? JSONEncoder().encode(map) {
            DiskBlobStore.save(data, namespace: "IdeaStore", key: execItemsKey)
        }
    }

    func executionItems(for ideaID: UUID) -> [ExecutionItem] {
        loadExecMap()[ideaID] ?? []
    }

    func ensureExecutionPlan(for ideaID: UUID, baseActions: [String]) {
        var map = loadExecMap()
        if let existing = map[ideaID], !existing.isEmpty { return }

        let defaults = [
            "Define ICP in 1 sentence.",
            "Write a one-paragraph offer + CTA.",
            "DM 10 prospects with the offer.",
            "Collect 5 feedback signals.",
            "Tighten hook + positioning.",
            "Ship a simple v1 deliverable.",
            "Ask for 3 testimonials/screenshots."
        ]

        let mergedTexts = Array((baseActions + defaults).prefix(7))
        let merged = mergedTexts.map { ExecutionItem(text: $0) }

        map[ideaID] = merged
        saveExecMap(map)
        objectWillChange.send()
    }

    func toggleExecutionDone(ideaID: UUID, itemID: UUID) {
        var map = loadExecMap()
        guard var arr = map[ideaID],
              let idx = arr.firstIndex(where: { $0.id == itemID })
        else { return }

        arr[idx].isDone.toggle()
        map[ideaID] = arr
        saveExecMap(map)
        objectWillChange.send()
    }

    func resetExecution(ideaID: UUID) {
        var map = loadExecMap()
        map[ideaID] = []
        saveExecMap(map)
        objectWillChange.send()
    }

    private func removeExecutionData(for ideaID: UUID) {
        var map = loadExecMap()
        if map.removeValue(forKey: ideaID) != nil {
            saveExecMap(map)
            objectWillChange.send()
        }
    }

    private func clearAllExecutionData() {
        UserDefaults.standard.removeObject(forKey: execItemsKey)
        objectWillChange.send()
    }
}
