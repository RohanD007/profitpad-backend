//
//  IdeaDeepChatService.swift
//  ProfitPad
//

import Foundation
import Network

final class IdeaDeepChatService {

    static let shared = IdeaDeepChatService()
    private init() {
        startNetworkMonitor()
    }

    private let endpoint = "https://api.openai.com/v1/chat/completions"
    let apiKey = ProcessInfo.processInfo.environment["OPENAI_API_KEY"] ?? ""

    // MARK: - Network Monitor
    private let monitor = NWPathMonitor()
    private let monitorQueue = DispatchQueue(label: "DeepChatNetworkMonitorQueue")
    private var isNetworkAvailable: Bool = true

    private func startNetworkMonitor() {
        monitor.pathUpdateHandler = { path in
            self.isNetworkAvailable = (path.status == .satisfied)
        }
        monitor.start(queue: monitorQueue)
    }

    // =========================================================
    // MAIN FUNCTION — accepts entire chat history
    // =========================================================
    func respond(to history: [ChatMessage], about idea: Idea) async -> String {

        // 🔥 Network Protection v2
        if !isNetworkAvailable {
            return "⚠️ No internet connection."
        }

        // Convert history to OpenAI format
        let chatHistory: [[String: String]] = history.map { msg in
            [
                "role": msg.isUser ? "user" : "assistant",
                "content": msg.text
            ]
        }

        let systemPrompt = """
        You are ProfitPad AI — a witty, emotional, strategic,
        context-aware business idea advisor.

        • No Markdown syntax like ** or __.
        • Understand ambiguous references using full chat history.
        • Friendly conversational tone.
        """

        let ideaContext = """
        IDEA CONTEXT:
        Title: \(idea.title)
        Description: \(idea.ideaDescription)
        Monetization: \(idea.monetization.joined(separator: ", "))
        Actions: \(idea.actions.joined(separator: ", "))
        """

        var payloadMessages: [[String: String]] = [
            ["role": "system", "content": systemPrompt],
            ["role": "system", "content": ideaContext]
        ]
        payloadMessages += chatHistory

        let payload: [String: Any] = [
            "model": "gpt-4.1",
            "messages": payloadMessages,
            "temperature": 0.95
        ]

        guard let body = try? JSONSerialization.data(withJSONObject: payload) else {
            return "⚠️ Request error."
        }

        var request = URLRequest(url: URL(string: endpoint)!)
        request.httpMethod = "POST"
        request.addValue("Bearer \(apiKey)", forHTTPHeaderField: "Authorization")
        request.addValue("application/json", forHTTPHeaderField: "Content-Type")
        request.httpBody = body

        do {
            let (data, _) = try await URLSession.shared.data(for: request)

            // 🔥 SAFE PARSING LAYER (NO MORE Unexpected AI response)
            if let output = extractBestContent(from: data) {
                return output.replacingOccurrences(of: "**", with: "")
            } else {
                return "⚠️ AI returned an empty reply."
            }

        } catch {
            return "⚠️ Network error: \(error.localizedDescription)"
        }
    }

    // =========================================================
    // MARK: - SAFE JSON PARSER v3 (handles ALL OpenAI cases)
    // =========================================================
    private func extractBestContent(from data: Data) -> String? {

        guard let json = try? JSONSerialization.jsonObject(with: data) as? [String: Any] else {
            return nil
        }

        // Case 1 — API error structure
        if let error = json["error"] as? [String: Any],
           let message = error["message"] as? String {
            return "⚠️ AI Error: \(message)"
        }

        guard let choices = json["choices"] as? [[String: Any]] else {
            return nil
        }

        // Case 2 — Normal message
        if let msg = choices.first?["message"] as? [String: Any],
           let content = msg["content"] as? String,
           !content.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty {
            return content
        }

        // Case 3 — streaming delta content
        if let delta = choices.first?["delta"] as? [String: Any],
           let content = delta["content"] as? String,
           !content.isEmpty {
            return content
        }

        // Case 4 — tool call fallback
        if let msg = choices.first?["message"] as? [String: Any],
           let toolText = msg["tool_calls"] as? [[String: Any]] {
            return toolText.description
        }

        return nil
    }
}
