//
//  AIChatService.swift
//  ProfitPad
//
//  Created by Rohan Dengle on 11/16/25.
//

import Foundation

// MARK: - Simple Local AI (No API, Patent-Safe)

actor AIChatService {

    static let shared = AIChatService()

    private let systemPrompt = """
You are ProfitPad AI.

Your job:
- Generate business ideas that have NO existing patents.
- NEVER mention "I cannot check patents" — instead REWRITE ideas to be original.
- Make ideas simple, practical, and low-cost.
- Avoid using words like: patented, copyrighted, trademarked.
- Do not hallucinate patents — just avoid risky tech categories (AI chips, medical devices).
- Focus on small digital tools, micro-SaaS, automations, Notion templates, niche utilities.
"""

    // ---------------------------------------------------------
    // MARK: - REQUIRED PUBLIC API (What ChatbotView Calls)
    // ---------------------------------------------------------

    /// ChatbotView calls THIS
    func sendMessage(_ text: String) async -> String {
        return await chat(userText: text)
    }

    /// Backwards compatibility if any old code calls `.send(_:)`
    func send(_ text: String) async -> String {
        return await chat(userText: text)
    }

    // ---------------------------------------------------------
    // MARK: - Main Chat Logic
    // ---------------------------------------------------------

    func chat(userText: String) async -> String {
        let safeIdea = generatePatentSafeIdea(from: userText)
        return safeIdea
    }

    // ---------------------------------------------------------
    // MARK: - Patent-Safe Idea Generator
    // ---------------------------------------------------------

    private func generatePatentSafeIdea(from text: String) -> String {

        let lowered = text.lowercased()

        if lowered.contains("delivery") {
            return """
Here’s a patent-safe idea:

**Neighborhood Micro-Runner Network**
A lightweight app where neighbors volunteer for micro-deliveries (coffee, small items). No algorithms, no routing tech — just community posting and simple chat.

**Why no patent risk:** This is a coordination tool, not a logistics algorithm.
"""
        }

        if lowered.contains("fitness") {
            return """
Try this no-patent idea:

**Minimalist Habit-Loop Fitness Coach**
A tiny app that guides users through 60-second micro-workouts using timer loops and positive messages. No sensors, no AI training, no biomechanics analysis.

**Zero patent risk:** Uses basic timers + text prompts only.
"""
        }

        // Default fallback idea
        return """
Here’s a safe original idea:

**Micro-Problem Validator**
Enter a problem. The app instantly generates:
- 3 market signals
- 3 monetization angles
- 3 audience segments
- A 7-day action plan

**Patent-safe:** Simple content generation, no proprietary tech required.
"""
    }
}

