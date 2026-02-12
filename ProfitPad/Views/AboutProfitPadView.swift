import SwiftUI

struct AboutProfitPadView: View {
    @Environment(\.dismiss) var dismiss

    var body: some View {
        NavigationStack {
            ZStack {
                LiveBackground().ignoresSafeArea()

                VStack(alignment: .leading, spacing: 24) {

                    backButton

                    Text("About ProfitPad")
                        .font(.system(size: 32, weight: .heavy))
                        .foregroundStyle(
                            LinearGradient(colors: [.pink, .orange],
                                           startPoint: .leading,
                                           endPoint: .trailing)
                        )

                    GlowCard(title: "Our Mission") {
                        VStack(alignment: .leading, spacing: 10) {
                            Text("ProfitPad helps you generate, manage, and transform your ideas into real products and businesses using an AI-powered workflow designed for simplicity and creativity.")
                                .foregroundColor(.white.opacity(0.9))
                                .font(.system(size: 15))

                            Text("Version 1.0.0")
                                .foregroundColor(.white.opacity(0.6))
                                .font(.system(size: 13))
                        }
                    }

                    Spacer()
                }
                .padding(.horizontal, 20)
                .padding(.top, 10)
            }
        }
        .navigationBarBackButtonHidden(true)
    }

    private var backButton: some View {
        Button { dismiss() } label: {
            Circle()
                .fill(Color.white.opacity(0.12))
                .frame(width: 42, height: 42)
                .overlay(
                    Image(systemName: "chevron.left")
                        .foregroundColor(.white)
                        .font(.system(size: 18, weight: .bold))
                )
        }
    }
}
