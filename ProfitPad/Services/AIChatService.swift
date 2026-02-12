import Foundation

final class AIChatService {
    static let shared = AIChatService()
    private let endpoint = "https://api.openai.com/v1/chat/completions"
    private let apiKey = ProcessInfo.processInfo.environment["OPENAI_API_KEY"] ?? ""
    private init() {}

    func chat(userText: String) async -> String {
        let systemPrompt = """
        You are an expert business strategist who transforms problems and personal advantages into actionable, monetizable business ideas. Your responses should be practical, creative, and immediately actionable.

        CRITICAL: Focus HEAVILY on generating completely original, patent-free ideas. Think deeply about unique angles, novel combinations, and innovative approaches that haven't been patented. Avoid common, obvious solutions.

        When given a problem and a unique advantage, generate a complete business opportunity breakdown with:
        1. A catchy, unique title (max 10 words) - ensure it's not a trademarked or patented concept
        2. A super punchy marketing hook (max 12 words - make it irresistible!)
        3. At least 5 detailed, compelling description points explaining why this idea is amazing, unique, and valuable (each point should be 15-25 words)
        4. A clear but CONCISE monetization strategy (2-3 bullet points max, each under 15 words)
        5. 3 quick action steps to validate the idea within 48 hours
        6. 2-3 recommended platforms to launch

        Keep language energizing and entrepreneurial. Focus on originality, uniqueness, speed, clarity, and market validation. Make sure the idea is innovative and not covered by existing patents!
        """

        let messages: [[String: String]] = [
            ["role": "system", "content": systemPrompt],
            ["role": "user", "content": userText]
        ]

        let payload: [String: Any] = [
            "model": "gpt-4",
            "messages": messages
        ]

        guard let jsonData = try? JSONSerialization.data(withJSONObject: payload) else {
            return "⚠️ Error forming request."
        }

        var request = URLRequest(url: URL(string: endpoint)!)
        request.httpMethod = "POST"
        request.setValue("Bearer \(apiKey)", forHTTPHeaderField: "Authorization")
        request.setValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = jsonData

        do {
            let (data, _) = try await URLSession.shared.data(for: request)
            if let response = try? JSONDecoder().decode(AIChatResponse.self, from: data) {
                return response.choices.first?.message.content ?? "⚠️ Empty response."
            } else {
                return "⚠️ Couldn't decode response."
            }
        } catch {
            return "⚠️ Request failed: \(error.localizedDescription)"
        }
    }
}

// MARK: - OpenAI Response Types
struct AIChatResponse: Codable {
    let choices: [AIChatChoice]
}

struct AIChatChoice: Codable {
    let message: AIChatMessage
}

struct AIChatMessage: Codable {
    let content: String
}
