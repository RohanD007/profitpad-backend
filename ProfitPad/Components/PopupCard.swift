//
//  PopupCard.swift
//  ProfitPad
//

import SwiftUI

struct PopupCard: View {

    let tab: IdeaTab
    let idea: Idea
    @Binding var isShowing: Bool

    @State private var glow = false
    @State private var appearedIndices: Set<Int> = []
    @State private var emojiCache: [Int: String] = [:]   // index → emoji

    // MARK: - BORDER COLORS
    private var borderColors: [Color] {
        switch tab {
        case .description: return [.yellow, .orange]
        case .monetization: return [.green, .orange]
        case .actions: return [.blue, .orange]
        }
    }

    // MARK: - CLEAN PARSED SENTENCES (NO EMOJIS)
    private var parsedSentences: [String] {
        let noEmoji = idea.ideaDescription
            .unicodeScalars
            .filter { !$0.properties.isEmoji }
            .map(String.init)
            .joined()

        return noEmoji
            .replacingOccurrences(of: "\n", with: " ")
            .replacingOccurrences(of: "•", with: "")
            .components(separatedBy: ".")
            .map { $0.trimmingCharacters(in: .whitespaces) }
            .filter { !$0.isEmpty }
    }

    private var hook: String { parsedSentences.first ?? "" }
    private var descriptionPoints: [String] { Array(parsedSentences.dropFirst()) }

    // MARK: - RULE STRUCTURE
    private struct EmojiRule {
        let keywords: [String]
        let emoji: String
        let weight: Double
    }

    // MARK: - EMOJI RULES (NO DUPLICATES)
    private let emojiRules: [EmojiRule] = [
        .init(keywords: ["tennis","training","practice"], emoji: "🎾", weight: 1.4),
        .init(keywords: ["mind","focus","mental"], emoji: "🧠", weight: 1.3),
        .init(keywords: ["community","group","social"], emoji: "🤝", weight: 1.3),
        .init(keywords: ["speed","quick","sprint"], emoji: "⚡️", weight: 1.2),
        .init(keywords: ["grow","boost","progress"], emoji: "📈", weight: 1.1),
        .init(keywords: ["create","art","design"], emoji: "🎨", weight: 1.1),
        .init(keywords: ["skill","master","learn"], emoji: "🏅", weight: 1.2),
        .init(keywords: ["inspire","idea","spark"], emoji: "💡", weight: 1.1),
        .init(keywords: ["coach","guide","mentor"], emoji: "🎯", weight: 1.2),
        .init(keywords: ["habit","routine","daily"], emoji: "⏱️", weight: 1.0),
        .init(keywords: ["power","dominate","strong"], emoji: "💥", weight: 1.1),
        .init(keywords: ["motivate","reward","dopamine"], emoji: "✨", weight: 1.0)
    ]

    // MARK: - BEST EMOJI PICKER
    private func bestEmoji(for text: String) -> String {
        let lower = text.lowercased()
        var best: (emoji: String, score: Double) = ("⭐️", 0)

        for rule in emojiRules {
            let matches = rule.keywords.filter { lower.contains($0) }.count
            if matches > 0 {
                let score = Double(matches) * rule.weight
                if score > best.score {
                    best = (rule.emoji, score)
                }
            }
        }
        return best.emoji
    }

    // MARK: - FINAL EMOJI COMPUTATION (NO REPEATS)
    private func generateEmojiMap(for texts: [String]) -> [Int: String] {
        var used: Set<String> = []
        var map: [Int: String] = [:]

        for (i, t) in texts.enumerated() {
            var candidate = bestEmoji(for: t)

            if used.contains(candidate) {
                // pick next unused emoji from the list
                if let newEmoji = emojiRules.map({ $0.emoji }).first(where: { !used.contains($0) }) {
                    candidate = newEmoji
                }
            }

            used.insert(candidate)
            map[i] = candidate
        }

        return map
    }

    // MARK: - BODY
    var body: some View {
        ZStack {
            Color.clear.ignoresSafeArea()

            popupBox
                .padding(.horizontal, 20)
        }
        .onAppear {
            appearedIndices.removeAll()

            switch tab {
            case .description:
                emojiCache = generateEmojiMap(for: [hook] + descriptionPoints)
            case .monetization:
                emojiCache = generateEmojiMap(for: idea.monetization)
            case .actions:
                emojiCache = generateEmojiMap(for: idea.actions)
            }

            withAnimation(.easeInOut(duration: 1.6).repeatForever(autoreverses: true)) {
                glow.toggle()
            }
        }
    }

    // MARK: - POPUP LAYOUT
    private var popupBox: some View {
        VStack(spacing: 26) {

            // CLOSE BUTTON
            HStack {
                Spacer()
                Button {
                    withAnimation(.spring(response: 0.4, dampingFraction: 0.8)) {
                        isShowing = false
                    }
                } label: {
                    Image(systemName: "xmark.circle.fill")
                        .font(.system(size: 36))
                        .foregroundColor(.white.opacity(0.95))
                }
            }

            // TITLE
            Text(tab.title)
                .font(.system(size: 30, weight: .heavy))
                .foregroundStyle(
                    LinearGradient(colors: [.pink, .orange],
                                   startPoint: .leading,
                                   endPoint: .trailing)
                )

            // CONTENT
            ScrollView(showsIndicators: false) {
                VStack(alignment: .leading, spacing: 20) {

                    if tab == .description {
                        sectionHeader("Hook", color: .orange)
                        animatedBullet(hook, idx: 0)

                        sectionHeader("Description", color: .purple)
                        ForEach(descriptionPoints.indices, id: \.self) { i in
                            animatedBullet(descriptionPoints[i], idx: i + 1)
                        }
                    }

                    if tab == .monetization {
                        sectionHeader("Monetization", color: .green)
                        ForEach(idea.monetization.indices, id: \.self) { i in
                            animatedBullet(idea.monetization[i], idx: i)
                        }
                        revenueBar
                    }

                    if tab == .actions {
                        sectionHeader("Quick Actions", color: .blue)
                        ForEach(idea.actions.indices, id: \.self) { i in
                            animatedBullet(idea.actions[i], idx: i)
                        }
                    }
                }
                .padding(.horizontal, 10)
            }

        }
        .padding()
        .background(RoundedRectangle(cornerRadius: 28).fill(Color.black))
        .overlay(neonBorder)
        .overlay(neonGlow)
    }

    // MARK: - SECTION HEADER
    private func sectionHeader(_ text: String, color: Color) -> some View {
        Text(text)
            .font(.system(size: 22, weight: .bold))
            .foregroundStyle(
                LinearGradient(colors: [color, .orange],
                               startPoint: .leading,
                               endPoint: .trailing)
            )
            .padding(.top, 6)
    }

    // MARK: - BULLET (CHAMPAGNE GRADIENT + STAGGER)
    private func animatedBullet(_ text: String, idx: Int) -> some View {
        // strip emojis from the line again just in case
        let cleaned = text
            .unicodeScalars
            .filter { !$0.properties.isEmoji }
            .map(String.init)
            .joined()

        let bullet = emojiCache[idx] ?? "✨"
        let visible = appearedIndices.contains(idx)

        return HStack(alignment: .top, spacing: 12) {

            Text(bullet)
                .font(.system(size: 22))

            Text(cleaned)
                .font(.system(size: 17, weight: .semibold))
                .foregroundStyle(
                    LinearGradient(
                        colors: [
                            Color.white,
                            Color(hex: "#C7C7C7"),   // silver
                            Color(hex: "#E8D4A2")    // champagne
                        ],
                        startPoint: .topLeading,
                        endPoint: .bottomTrailing
                    )
                )
        }
        .opacity(visible ? 1 : 0)
        .offset(x: visible ? 0 : -30)
        .animation(.easeOut(duration: 0.45).delay(Double(idx) * 0.12),
                   value: visible)
        .onAppear {
            appearedIndices.insert(idx)
        }
    }

    // MARK: - NEON BORDER
    private var neonBorder: some View {
        RoundedRectangle(cornerRadius: 28)
            .stroke(
                LinearGradient(
                    colors: [
                        borderColors[0].opacity(glow ? 1.0 : 0.3),
                        borderColors[1].opacity(glow ? 1.0 : 0.3)
                    ],
                    startPoint: .topLeading,
                    endPoint: .bottomTrailing
                ),
                lineWidth: glow ? 5 : 2
            )
    }

    // MARK: - OUTER GLOW
    private var neonGlow: some View {
        RoundedRectangle(cornerRadius: 28)
            .stroke(
                LinearGradient(
                    colors: [
                        borderColors[0].opacity(glow ? 0.5 : 0.1),
                        borderColors[1].opacity(glow ? 0.5 : 0.1)
                    ],
                    startPoint: .topLeading,
                    endPoint: .bottomTrailing
                ),
                lineWidth: glow ? 9 : 4
            )
            .blur(radius: glow ? 15 : 8)
    }

    // MARK: - REVENUE SCORE BAR
    private var revenueBar: some View {
        VStack(alignment: .leading, spacing: 12) {

            sectionHeader("Revenue Score", color: .pink)

            ZStack(alignment: .leading) {

                RoundedRectangle(cornerRadius: 12)
                    .fill(Color.white.opacity(0.18))
                    .frame(height: 20)

                RoundedRectangle(cornerRadius: 12)
                    .fill(
                        LinearGradient(colors: [.pink, .orange],
                                       startPoint: .leading,
                                       endPoint: .trailing)
                    )
                    .frame(
                        width: CGFloat(max(10, min(idea.monetizationPotential, 100))) * 2.4,
                        height: 20
                    )
            }

            Text("\(idea.monetizationPotential)/100")
                .foregroundColor(.white.opacity(0.9))
                .font(.system(size: 15, weight: .medium))
        }
        .padding(.top, 10)
    }
}
