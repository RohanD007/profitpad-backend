import SwiftUI

struct AuthSheetView: View {
    @Environment(\.dismiss) private var dismiss
    @StateObject private var auth = AuthManager.shared

    enum AuthMode: String, CaseIterable {
        case login = "Login"
        case signup = "Sign Up"
    }

    @State private var authMode: AuthMode = .login
    @State private var email: String = ""
    @State private var password: String = ""

    @State private var isLoading = false
    @State private var errorText: String?

    var body: some View {
        ZStack {
            LinearGradient(
                colors: [
                    Color.black.opacity(0.94),
                    Color(hex: "#13001E"),
                    Color(hex: "#050814")
                ],
                startPoint: .topLeading,
                endPoint: .bottomTrailing
            )
            .ignoresSafeArea()

            VStack(spacing: 18) {
                Capsule()
                    .fill(Color.white.opacity(0.18))
                    .frame(width: 44, height: 5)
                    .padding(.top, 8)

                Text(authMode == .login ? "Welcome Back" : "Create Account")
                    .font(.system(size: 30, weight: .semibold))
                    .foregroundStyle(
                        LinearGradient(
                            colors: [Color(hex: "#A585A0"), Color(hex: "#A79BD0")],
                            startPoint: .leading,
                            endPoint: .trailing
                        )
                    )

                Text(authMode == .login ? "Login to your Romiia account" : "Sign up for Romiia")
                    .font(.system(size: 15, weight: .semibold))
                    .foregroundColor(.white.opacity(0.72))

                HStack(spacing: 8) {
                    ForEach(AuthMode.allCases, id: \.self) { mode in
                        Button {
                            authMode = mode
                            resetMessages()
                        } label: {
                            Text(LocalizedStringKey(mode.rawValue))
                                .font(.system(size: 14, weight: .semibold))
                                .foregroundColor(.white)
                                .frame(maxWidth: .infinity)
                                .frame(height: 44)
                                .background(
                                    RoundedRectangle(cornerRadius: 14)
                                        .fill(
                                            mode == authMode
                                            ? AnyShapeStyle(
                                                LinearGradient(
                                                    colors: [Color(hex: "#A585A0"), Color(hex: "#A79BD0")],
                                                    startPoint: .leading,
                                                    endPoint: .trailing
                                                )
                                            )
                                            : AnyShapeStyle(Color.white.opacity(0.08))
                                        )
                                )
                        }
                        .buttonStyle(.plain)
                    }
                }

                VStack(spacing: 14) {
                    sexyField(
                        placeholder: "Email address",
                        text: $email,
                        keyboard: .emailAddress
                    )

                    SecureField("Password", text: $password)
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                        .font(.system(size: 18, weight: .semibold))
                        .foregroundColor(.white)
                        .padding(.horizontal, 18)
                        .frame(height: 60)
                        .background(
                            RoundedRectangle(cornerRadius: 22)
                                .fill(Color.white.opacity(0.08))
                                .overlay(
                                    RoundedRectangle(cornerRadius: 22)
                                        .stroke(Color.white.opacity(0.08), lineWidth: 1)
                                )
                        )
                }

                if let errorText {
                    Text(errorText)
                        .font(.system(size: 14, weight: .semibold))
                        .foregroundColor(.red.opacity(0.95))
                        .frame(maxWidth: .infinity, alignment: .leading)
                }

                Button {
                    Task { await submitPrimaryAction() }
                } label: {
                    ZStack {
                        RoundedRectangle(cornerRadius: 24)
                            .fill(
                                LinearGradient(
                                    colors: [Color(hex: "#F8C55F"), Color(hex: "#F06B9A")],
                                    startPoint: .leading,
                                    endPoint: .trailing
                                )
                            )
                            .frame(height: 62)

                        Text(isLoading ? "Please wait..." : (authMode == .login ? "LOG IN" : "SIGN UP"))
                            .font(.system(size: 19, weight: .semibold))
                            .foregroundColor(.white)
                    }
                }
                .buttonStyle(.plain)
                .disabled(isLoading || emailTrimmed.isEmpty || passwordTrimmed.isEmpty)

                Button {
                    withAnimation(.spring(response: 0.32, dampingFraction: 0.84)) {
                        authMode = authMode == .login ? .signup : .login
                        resetMessages()
                    }
                } label: {
                    Text(
                        authMode == .login
                        ? "Not a member? Sign up now"
                        : "Already have an account? Log in"
                    )
                    .font(.system(size: 16, weight: .semibold))
                    .foregroundColor(.white.opacity(0.82))
                }

                Button("Cancel") {
                    dismiss()
                }
                .font(.system(size: 16, weight: .medium))
                .foregroundColor(.white.opacity(0.55))
                .padding(.top, 2)
            }
            .padding(.horizontal, 22)
            .padding(.vertical, 24)
        }
        .presentationDetents([.height(540)])
        .presentationCornerRadius(30)
    }

    private var emailTrimmed: String {
        email.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    private var passwordTrimmed: String {
        password.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    private func resetMessages() {
        errorText = nil
    }

    @ViewBuilder
    private func sexyField(
        placeholder: String,
        text: Binding<String>,
        keyboard: UIKeyboardType
    ) -> some View {
        TextField(placeholder, text: text)
            .textInputAutocapitalization(.never)
            .autocorrectionDisabled()
            .keyboardType(keyboard)
            .font(.system(size: 18, weight: .semibold))
            .foregroundColor(.white)
            .padding(.horizontal, 18)
            .frame(height: 60)
            .background(
                RoundedRectangle(cornerRadius: 22)
                    .fill(Color.white.opacity(0.08))
                    .overlay(
                        RoundedRectangle(cornerRadius: 22)
                            .stroke(Color.white.opacity(0.08), lineWidth: 1)
                    )
            )
    }

    private func submitPrimaryAction() async {
        resetMessages()
        isLoading = true
        defer { isLoading = false }

        do {
            switch authMode {
            case .login:
                try await auth.signIn(email: emailTrimmed, password: passwordTrimmed)
                dismiss()

            case .signup:
                try await auth.signUp(email: emailTrimmed, password: passwordTrimmed)
                dismiss()
            }
        } catch {
            errorText = error.localizedDescription
        }
    }
}
