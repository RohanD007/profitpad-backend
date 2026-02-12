import Foundation

// MARK: - OpenAI request models

struct ChatRequest: Encodable {
    let model: String
    let messages: [ChatMessageRequest]
}

struct ChatMessageRequest: Encodable {
    let role: String
    let content: String
}

// MARK: - Service
class PatentService {
    static let shared = PatentService()
    private let apiKey = ProcessInfo.processInfo.environment["OPENAI_API_KEY"] ?? ""

    func checkAndFixIdea(text: String) async throws -> Idea {
        let result = try await call(
            model: "gpt-o1-mini",
            prompt: """
            Check for patents. Return SAFE, WARNING or BLOCKED.
            Idea:
            \(text)
            """
        )

        if result.contains("SAFE") {
            return RefineService.shared.parseIdea(from: text)
        }

        let regenerated = try await call(
            model: "gpt-4.1",
            prompt: """
            Regenerate idea with zero patent conflicts.
            Original:
            \(text)
            """
        )

        return RefineService.shared.parseIdea(from: regenerated)
    }

    func call(model: String, prompt: String) async throws -> String {
        var req = URLRequest(
            url: URL(string: "https://api.openai.com/v1/chat/completions")!
        )
        req.httpMethod = "POST"
        req.addValue("Bearer \(apiKey)", forHTTPHeaderField: "Authorization")
        req.addValue("application/json", forHTTPHeaderField: "Content-Type")

        let requestBody = ChatRequest(
            model: model,
            messages: [
                ChatMessageRequest(role: "user", content: prompt)
            ]
        )

        req.httpBody = try JSONEncoder().encode(requestBody)

        let (data, _) = try await URLSession.shared.data(for: req)
        let json = try JSONSerialization.jsonObject(with: data) as! [String: Any]
        let choices = json["choices"] as! [[String: Any]]

        return (choices.first!["message"] as! [String: Any])["content"] as! String
    }
}

