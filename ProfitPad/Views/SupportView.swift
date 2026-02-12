//
//  SupportView.swift
//  ProfitPad
//

import SwiftUI
import UIKit

struct SupportView: View {

    @Environment(\.dismiss) private var dismiss

    @State private var showFAQ = false
    @State private var showDocs = false

    var body: some View {

        ZStack {
            LiveBackground().ignoresSafeArea()

            ScrollView(showsIndicators: false) {
                VStack(alignment: .leading, spacing: 26) {

                    VStack(alignment: .leading, spacing: 10) {

                        Button(action: { dismiss() }) {
                            ZStack {
                                Circle()
                                    .fill(Color.white.opacity(0.12))
                                    .frame(width: 42, height: 42)

                                Image(systemName: "chevron.left")
                                    .foregroundColor(.white)
                                    .font(.system(size: 20, weight: .medium))
                            }
                            .shadow(color: .black.opacity(0.3), radius: 6, y: 3)
                        }
                        .padding(.top, 4)

                        Text("Support")
                            .font(.system(size: 32, weight: .heavy))
                            .foregroundStyle(
                                LinearGradient(colors: [.pink, .orange],
                                               startPoint: .leading,
                                               endPoint: .trailing)
                            )
                            .padding(.leading, 4)
                    }
                    .padding(.horizontal)

                    GlowCard(title: "Help & Support") {

                        SupportRow(
                            icon: "questionmark.circle.fill",
                            iconColor: .white,
                            title: "FAQs",
                            subtitle: "How ideas work, favorites, and deleting"
                        ) {
                            UIImpactFeedbackGenerator(style: .light).impactOccurred()
                            showFAQ = true
                        }

                        SupportRow(
                            icon: "book.fill",
                            iconColor: .white,
                            title: "Documentation",
                            subtitle: "Setup steps and getting started"
                        ) {
                            UIImpactFeedbackGenerator(style: .light).impactOccurred()
                            showDocs = true
                        }
                    }

                    Spacer().frame(height: 80)
                }
                .padding(.horizontal)
            }
        }
        .navigationBarBackButtonHidden(true)
        .sheet(isPresented: $showFAQ) { FAQSheet }
        .sheet(isPresented: $showDocs) { DocumentationSheet }
    }

    // MARK: - FAQ Sheet

    private var FAQSheet: some View {
        premiumSheet(title: "FAQs") {
            ScrollView(showsIndicators: false) {
                VStack(alignment: .leading, spacing: 14) {

                    FAQItem(
                        q: "How is ProfitPad generating ideas?",
                        a: """
                        ProfitPad turns your inputs into a structured idea blueprint.
                        It evaluates feasibility, differentiation, monetization, and execution complexity,
                        then outputs a refined idea with a clear target user and revenue path.
                        """
                    )

                    FAQItem(
                        q: "How do I favorite / unfavorite an idea?",
                        a: """
                        List view: swipe right on an idea to favorite or unfavorite it.
                        """
                    )

                    FAQItem(
                        q: "How do I delete an idea?",
                        a: """
                        Grid view: long-press an idea card to delete it.
                        """
                    )

                    Spacer().frame(height: 10)
                }
                .padding(.horizontal, 6)
                .padding(.bottom, 12)
            }
        }
    }

    // MARK: - Documentation Sheet

    private var DocumentationSheet: some View {
        premiumSheet(title: "Setup") {
            ScrollView(showsIndicators: false) {
                VStack(alignment: .leading, spacing: 14) {

                    DocSection(
                        title: "1) Create your account",
                        text: "Sign up or log in. Verify your email so your account is secure."
                    )

                    DocSection(
                        title: "2) Generate your first idea",
                        text: """
                        Go to the generator and enter:

                        • Your Problem Statement — What real-world problem are you solving?
                        • Your Advantage Statement — Why are you uniquely positioned to solve it?

                        Then tap Generate. ProfitPad transforms this into a structured business idea.
                        """
                    )

                    DocSection(
                        title: "3) Save + organize",
                        text: "Swipe right in list view to favorite ideas. Long-press in grid view to delete ideas you don't want."
                    )

                    DocSection(
                        title: "4) Troubleshooting",
                        text: "Force close and reopen the app if stuck. Ensure you have internet connectivity."
                    )

                    Spacer().frame(height: 10)
                }
                .padding(.horizontal, 6)
                .padding(.bottom, 12)
            }
        }
    }

    // MARK: - Premium Sheet

    private func premiumSheet(title: String,
                              @ViewBuilder content: @escaping () -> some View) -> some View {
        ZStack {
            Rectangle()
                .fill(.ultraThinMaterial)
                .ignoresSafeArea()

            VStack(spacing: 14) {
                Text(title)
                    .font(.title2.bold())
                    .foregroundColor(.white)
                    .padding(.top, 10)

                content()
                    .frame(maxWidth: .infinity, maxHeight: .infinity)

                Spacer(minLength: 6)
            }
            .padding(.top, 6)
        }
        .presentationDetents([.medium, .large])
        .presentationCornerRadius(28)
        .presentationDragIndicator(.hidden)
    }
}


// MARK: - Row Style

struct SupportRow: View {
    var icon: String
    var iconColor: Color
    var title: String
    var subtitle: String
    var action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: 14) {

                ZStack {
                    RoundedRectangle(cornerRadius: 12)
                        .fill(.ultraThinMaterial)
                        .opacity(0.30)
                        .frame(width: 48, height: 48)

                    Image(systemName: icon)
                        .foregroundColor(iconColor)
                        .font(.system(size: 20, weight: .semibold))
                }

                VStack(alignment: .leading, spacing: 6) {
                    Text(title)
                        .foregroundColor(.white)
                        .font(.system(size: 17, weight: .semibold))
                        .lineLimit(1)

                    Text(subtitle)
                        .foregroundColor(.white.opacity(0.70))
                        .font(.system(size: 13, weight: .medium))
                        .lineLimit(2)
                        .fixedSize(horizontal: false, vertical: true)
                }

                Spacer()

                Image(systemName: "chevron.right")
                    .foregroundColor(.white.opacity(0.25))
            }
            .padding()
            .background(
                RoundedRectangle(cornerRadius: 20)
                    .fill(.ultraThinMaterial)
                    .opacity(0.18)
            )
        }
        .buttonStyle(.plain)
    }
}


// MARK: - FAQ / Docs Cards

private struct FAQItem: View {
    let q: String
    let a: String

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(q)
                .foregroundColor(.white)
                .font(.system(size: 16, weight: .semibold))

            Text(a)
                .foregroundColor(.white.opacity(0.72))
                .font(.system(size: 13.5, weight: .medium))
                .fixedSize(horizontal: false, vertical: true)
        }
        .padding(14)
        .background(
            RoundedRectangle(cornerRadius: 18)
                .fill(.ultraThinMaterial)
                .opacity(0.16)
        )
        .overlay(
            RoundedRectangle(cornerRadius: 18)
                .stroke(Color.white.opacity(0.10), lineWidth: 1)
        )
    }
}

private struct DocSection: View {
    let title: String
    let text: String

    var body: some View {
        VStack(alignment: .leading, spacing: 10) {
            Text(title)
                .foregroundColor(.white)
                .font(.system(size: 16, weight: .semibold))

            Text(text)
                .foregroundColor(.white.opacity(0.72))
                .font(.system(size: 13.5, weight: .medium))
                .fixedSize(horizontal: false, vertical: true)
        }
        .padding(14)
        .background(
            RoundedRectangle(cornerRadius: 18)
                .fill(.ultraThinMaterial)
                .opacity(0.16)
        )
        .overlay(
            RoundedRectangle(cornerRadius: 18)
                .stroke(Color.white.opacity(0.10), lineWidth: 1)
        )
    }
}

