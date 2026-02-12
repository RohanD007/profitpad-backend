//
//  PopupCard.swift
//

import SwiftUI

struct PopupCard: View {

    let tab: IdeaTab
    let idea: Idea

    @Binding var isShowing: Bool

    var body: some View {

        ZStack(alignment: .topTrailing) {

            VStack(alignment: .leading, spacing: 20) {

                Text(tab.title)
                    .font(.system(size: 30, weight: .bold))
                    .foregroundStyle(
                        LinearGradient(colors: [.pink, .orange],
                                       startPoint: .leading,
                                       endPoint: .trailing)
                    )

                // CONTENT
                VStack(alignment: .leading, spacing: 10) {

                    switch tab {

                    case .description:
                        Text(idea.ideaDescription)
                            .foregroundColor(.white)
                            .font(.system(size: 18))

                    case .monetization:
                        ForEach(idea.monetization, id: \.self) { bullet in
                            Text("• " + bullet.capitalized)
                                .foregroundColor(.white)
                                .font(.system(size: 18))
                        }

                    case .actions:
                        ForEach(idea.actions, id: \.self) { bullet in
                            Text("• " + bullet.capitalized)
                                .foregroundColor(.white)
                                .font(.system(size: 18))
                        }
                    }
                }

                // Score (only for monetization)
                if tab == .monetization {
                    VStack(alignment: .leading, spacing: 8) {
                        Text("Potential Score")
                            .foregroundColor(.white.opacity(0.9))
                            .font(.headline)

                        ZStack(alignment: .leading) {
                            RoundedRectangle(cornerRadius: 6)
                                .frame(height: 10)
                                .foregroundColor(.white.opacity(0.2))

                            RoundedRectangle(cornerRadius: 6)
                                .frame(width: CGFloat(idea.score) * 2, height: 10)
                                .foregroundStyle(
                                    LinearGradient(colors: [.red, .yellow, .green],
                                                   startPoint: .leading,
                                                   endPoint: .trailing)
                                )
                        }

                        Text("\(idea.score) / 100")
                            .foregroundColor(.white.opacity(0.8))
                            .font(.system(size: 16))
                    }
                    .padding(.top, 10)
                }

                Spacer()
            }
            .padding(30)
            .frame(maxWidth: .infinity, maxHeight: 520)
            .background(.black.opacity(0.85))
            .overlay(
                RoundedRectangle(cornerRadius: 22)
                    .stroke(
                        LinearGradient(colors: [.pink, .purple, .orange],
                                       startPoint: .topLeading,
                                       endPoint: .bottomTrailing),
                        lineWidth: 3
                    )
            )
            .cornerRadius(22)
            .padding(.horizontal, 20)
            .padding(.vertical, 100)

            // Close button
            Button {
                isShowing = false
            } label: {
                Image(systemName: "xmark.circle.fill")
                    .font(.system(size: 34))
                    .foregroundColor(.white)
            }
            .padding(.top, 15)
            .padding(.trailing, 25)
        }
    }
}
