//
//  AIService.swift
//  ProfitPad
//

import Foundation
import Network   // ← REQUIRED FOR NETWORK MONITOR

final class AIService {

    static let shared = AIService()

    private let apiKey = ProcessInfo.processInfo.environment["OPENAI_API_KEY"] ?? ""


    // =========================================================
    // 🔥 ULTRA-INTELLIGENT v3.6 — BRANDABLE + VIRAL + REALISTIC
    // =========================================================
    private let systemPrompt = """
You are an elite business strategist who generates ORIGINAL, PATENT-SAFE, HIGH-REALISM micro-business ideas based ONLY on the user's Problem and Advantage.

Your output MUST always be valid JSON using the following structure EXACTLY:

{
  "title": "",
  "hook": "",
  "descriptionPoints": ["", "", "", "", ""],
  "monetization": ["", "", ""],
  "actions": ["", "", ""],
  "platforms": ["", ""],
  "monetizationPotential": 40-98,
  "isPatentSafe": true
}

==============================================================
 🔥 BRANDABILITY ENGINE (NEW)
==============================================================
Title MUST:
- Be ≤4 words
- Be instantly brandable (like a trademark-ready name)
- Use rhythm, contrast, or punchy phonetics
- NEVER be generic (“smart”, “pro”, “ultimate”, “solution”, “best”, “app”)
- Feel viral-ready for TikTok, Instagram, or product branding

Examples to mimic:
“Creator Hustle Lab”, “ZeroRisk Studio”, “SparkShift Media”, “Local Blitz Hub”.

==============================================================
 🔥 VIRAL HOOK ENGINE (NEW)
==============================================================
Hook MUST:
- Be EXACTLY **one single sentence**
- Include an emotional transformation (“turn X into Y”)
- Include novelty or contrast
- Follow viral TikTok storytelling cadence
- Avoid commas that make run-ons
- NEVER include budget talk, pricing, or any multi-sentence structure

Examples:
“Turn the weak part of your routine into a skill people instantly pay attention to.”
“Transform your small advantage into a scroll-stopping income engine.”

==============================================================
 🔥 PSYCHOLOGY LAYERS IN DESCRIPTION (NEW)
==============================================================
All 5 descriptionPoints MUST:
- Use persuasion psychology:
    • Cialdini: authority, social proof, reciprocity  
    • Behavioral design: micro-dopamine loops  
    • Niche framing: credibility shortcuts  
- Be realistic, specific, actionable
- Zero fluff, zero generalities
- Not include money, budgets, or pricing

==============================================================
 🔥 ULTRA-REALISTIC MONETIZATION ENGINE (NEW)
==============================================================
Monetization MUST:
- EXACTLY 3 revenue streams
- Be realistic for ONE person
- Work in <21 days
- Be digital-first (AI services, templates, content, micro-agency)
- Be achievable with 0–minimal resources
- NO pricing, no budgets, no “charge $X”

==============================================================
 🔥 ACTIONS (START TODAY)
==============================================================
Actions MUST:
- EXACTLY 3 steps
- Be executable TODAY within 1–3 hours each
- Build momentum
- Use simple tools (TikTok, Notion, Canva, CapCut, email, phone)

==============================================================
 🔥 PLATFORM RULES
==============================================================
Must list exactly 2 platforms where this idea grows fastest.

==============================================================
 🔥 SPECIAL MODE — “NO CAPITAL MONEY MODE”
==============================================================
Triggered IF Problem or Advantage includes:
- “earn money”
- “get rich”
- “no money”
- “don’t have money”
- “broke”
- “need fast income”
- “make money quickly”
- “side income”
- “passive income”
- “need money now”

THEN DO THIS:

1. Generate a **zero-capital**, **fast-start**, **hyper-realistic** income idea.
2. Prefer these high-speed methods:
   - TikTok/YouTube faceless content
   - Clip editing micro-agency
   - Notion/Canva template store
   - Micro-consulting in personal skills
   - Local smartphone-only services
   - Viral challenges + livestreaming
   - Newsletter-as-a-service
   - DM outreach microservices
3. Must be executable THIS WEEK.
4. No apps, no SaaS, no long-term builds.
5. Monetization MUST reflect real, believable paths.

==============================================================
OUTPUT:
Valid JSON ONLY. No explanation, no commentary.
==============================================================
"""

    // =============================================
    // MARK: - NETWORK MONITOR (ONLY ADDITION YOU ASKED FOR)
    // =============================================
    private let monitor = NWPathMonitor()
    private let monitorQueue = DispatchQueue(label: "NetworkMonitorQueue")
    private(set) var isNetworkAvailable: Bool = true

    init() {
        monitor.pathUpdateHandler = { path in
            self.isNetworkAvailable = (path.status == .satisfied)
        }
        monitor.start(queue: monitorQueue)
    }

    // =========================================================
    // MARK: - Generate Idea
    // =========================================================
    func generateIdea(problem: String, advantage: String) async throws -> Idea {

        let userPrompt = """
        Problem: \(problem)
        Advantage: \(advantage)
        Generate JSON now. Title MUST be ≤4 words. Hook MUST be exactly one sentence.
        """

        let raw = try await callGPT(system: systemPrompt, user: userPrompt)
        let parsed = try JSONDecoder().decode(AIResponseModel.self, from: Data(raw.utf8))

        let fixedTitle = parsed.title
            .split(separator: " ")
            .prefix(4)
            .joined(separator: " ")

        let descriptionLines: [String] = parsed.descriptionPoints.map { point in
            "\(bulletEmoji(for: point)) \(point)"
        }

        let combinedDescription = """
        \(parsed.hook)

        \(descriptionLines.joined(separator: "\n"))
        """

        let generatedTags = generateTags(from: parsed)

        return Idea(
            title: fixedTitle,
            problem: problem,
            advantage: advantage,
            ideaDescription: combinedDescription,
            monetization: parsed.monetization,
            actions: parsed.actions,
            platforms: parsed.platforms,
            tags: generatedTags,
            score: parsed.monetizationPotential,
            potential: parsed.monetizationPotential * 2,
            monetizationPotential: parsed.monetizationPotential,
            nextStep: parsed.actions.first ?? "Start today.",
            date: Date(),
            isFavorite: false,
            isPatentSafe: parsed.isPatentSafe
        )
    }

    private func generateTags(from model: AIResponseModel) -> [String] {
        var tags: [String] = []

        if model.title.lowercased().contains("micro") { tags.append("Micro-Business") }
        if model.title.lowercased().contains("coach") { tags.append("Coaching") }
        if model.title.lowercased().contains("ai") { tags.append("AI") }

        return Array(Set(tags))
    }

    private func bulletEmoji(for text: String) -> String {
        let t = text.lowercased()

        if t.contains("ai") || t.contains("tech") { return "🤖" }
        if t.contains("growth") || t.contains("scale") { return "🚀" }
        if t.contains("create") || t.contains("idea") { return "💡" }
        if t.contains("goal") || t.contains("target") { return "🎯" }
        if t.contains("community") { return "🤝" }
        if t.contains("safe") || t.contains("security") { return "🛡️" }
        if t.contains("health") { return "❤️" }
        if t.contains("design") || t.contains("brand") { return "🎨" }
        if t.contains("eco") || t.contains("planet") { return "🌱" }
        if t.contains("video") || t.contains("content") { return "🎬" }
        if t.contains("fast") || t.contains("quick") { return "⚡️" }
        if t.contains("money") || t.contains("income") { return "💰" }

        return "✨"
    }

    // =========================================================
    // MARK: - GPT API CALL (ONLY PLACE WE ADDED CHECK)
    // =========================================================
    private func callGPT(system: String, user: String) async throws -> String {

        // ✅ PREVENTS "Unexpected AI Response" when unplugging USB cable
        if !isNetworkAvailable {
            throw NSError(
                domain: "AIService",
                code: -10,
                userInfo: [NSLocalizedDescriptionKey: "No network connection"]
            )
        }

        var req = URLRequest(url: URL(string: "https://api.openai.com/v1/chat/completions")!)
        req.httpMethod = "POST"
        req.addValue("Bearer \(apiKey)", forHTTPHeaderField: "Authorization")
        req.addValue("application/json", forHTTPHeaderField: "Content-Type")

        let body: [String: Any] = [
            "model": "gpt-4.1-mini",
            "response_format": ["type": "json_object"],
            "messages": [
                ["role": "system", "content": system],
                ["role": "user",   "content": user]
            ]
        ]

        req.httpBody = try JSONSerialization.data(withJSONObject: body)

        let (data, _) = try await URLSession.shared.data(for: req)
        let json = try JSONSerialization.jsonObject(with: data) as! [String: Any]
        let choices = json["choices"] as! [[String: Any]]
        let message = choices.first!["message"] as! [String: Any]

        return message["content"] as! String
    }
}


// =========================================================
// MARK: - Response Model
// =========================================================
struct AIResponseModel: Codable {
    let title: String
    let hook: String
    let descriptionPoints: [String]
    let monetization: [String]
    let actions: [String]
    let platforms: [String]
    let monetizationPotential: Int
    let isPatentSafe: Bool
}
