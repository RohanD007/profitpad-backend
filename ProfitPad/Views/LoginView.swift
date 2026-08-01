//
//  LoginView.swift
//  ProfitPad
//
//  Created by Rohan Dengle on 3/19/26.
//

import SwiftUI

struct LoginView: View {
    @StateObject private var auth = AuthManager.shared

    enum Mode { case signIn, signUp }

    @State private var mode: Mode = .signIn
    @State private var email = ""
    @State private var password = ""
    @State private var confirmPassword = ""
    @State private var showPassword = false

    @State private var isLoading = false
    @State private var errorMessage: String?
    @State private var infoMessage: String?

    @State private var appear = false
    @State private var showForgotSheet = false
    @FocusState private var focusedField: Field?
    private enum Field { case email, password, confirm }

    private var isSignUp: Bool { mode == .signUp }

    private var canSubmit: Bool {
        let e = email.trimmingCharacters(in: .whitespacesAndNewlines)
        let p = password.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !e.isEmpty, e.contains("@"), p.count >= 6 else { return false }
        if isSignUp { return p == confirmPassword.trimmingCharacters(in: .whitespacesAndNewlines) }
        return true
    }

    var body: some View {
        ZStack {
            LiveBackground()
                .ignoresSafeArea()

            ScrollView(showsIndicators: false) {
                VStack(spacing: 26) {
                    Spacer(minLength: 70)

                    brandHeader

                    glassCard

                    legalFootnote

                    Spacer(minLength: 30)
                }
                .padding(.horizontal, 22)
                .frame(maxWidth: .infinity)
            }
            .scrollDismissesKeyboard(.interactively)
        }
        .onTapGesture { focusedField = nil }
        .onAppear {
            withAnimation(.spring(response: 0.7, dampingFraction: 0.8)) { appear = true }
        }
        .sheet(isPresented: $showForgotSheet) {
            ForgotPasswordSheet(initialEmail: email)
                .presentationDetents([.height(360)])
                .presentationCornerRadius(28)
                .presentationBackground(.clear)
        }
    }

    // MARK: - Header

    private var brandHeader: some View {
        VStack(spacing: 12) {
            Image("RomiiaLogo")
                .resizable()
                .scaledToFill()
                .frame(width: 84, height: 84)
                .clipShape(RoundedRectangle(cornerRadius: 22, style: .continuous))
                .overlay(
                    RoundedRectangle(cornerRadius: 22, style: .continuous)
                        .stroke(Color.white.opacity(0.12), lineWidth: 1)
                )
                .shadow(color: Color(hex: "#A585A0").opacity(0.5), radius: 24, y: 8)
                .scaleEffect(appear ? 1 : 0.7)

            Text("Romiia")
                .font(.system(size: 44, weight: .semibold))
                .foregroundStyle(
                    LinearGradient(
                        colors: [Color(hex: "#A585A0"), Color(hex: "#A79BD0")],
                        startPoint: .leading, endPoint: .trailing
                    )
                )

            Text(isSignUp
                 ? "Create your account to start building."
                 : "Welcome back. Sign in to continue.")
                .font(.system(size: 15, weight: .medium))
                .foregroundColor(.white.opacity(0.72))
                .multilineTextAlignment(.center)
                .animation(.easeInOut, value: mode)
        }
        .opacity(appear ? 1 : 0)
        .offset(y: appear ? 0 : 16)
    }

    // MARK: - Card

    private var glassCard: some View {
        VStack(spacing: 16) {
            modeSwitcher

            field(icon: "envelope.fill", placeholder: "Email") {
                TextField("", text: $email, prompt: prompt("Email"))
                    .textInputAutocapitalization(.never)
                    .keyboardType(.emailAddress)
                    .textContentType(.emailAddress)
                    .autocorrectionDisabled()
                    .focused($focusedField, equals: .email)
                    .submitLabel(.next)
                    .onSubmit { focusedField = .password }
            }

            field(icon: "lock.fill", placeholder: "Password", trailing: passwordToggle) {
                Group {
                    if showPassword {
                        TextField("", text: $password, prompt: prompt("Password"))
                    } else {
                        SecureField("", text: $password, prompt: prompt("Password"))
                    }
                }
                .textInputAutocapitalization(.never)
                .autocorrectionDisabled()
                .textContentType(isSignUp ? .newPassword : .password)
                .focused($focusedField, equals: .password)
                .submitLabel(isSignUp ? .next : .go)
                .onSubmit { isSignUp ? (focusedField = .confirm) : submit() }
            }

            if isSignUp {
                field(icon: "checkmark.shield.fill", placeholder: "Confirm password") {
                    SecureField("", text: $confirmPassword, prompt: prompt("Confirm password"))
                        .textInputAutocapitalization(.never)
                        .autocorrectionDisabled()
                        .textContentType(.newPassword)
                        .focused($focusedField, equals: .confirm)
                        .submitLabel(.go)
                        .onSubmit { submit() }
                }
                .transition(.move(edge: .top).combined(with: .opacity))
            }

            if !isSignUp {
                HStack {
                    Spacer()
                    Button("Forgot password?") { showForgotSheet = true }
                        .font(.system(size: 13, weight: .semibold))
                        .foregroundColor(.white.opacity(0.75))
                }
            }

            if let errorMessage, !errorMessage.isEmpty {
                banner(errorMessage, color: .red)
            }
            if let infoMessage, !infoMessage.isEmpty {
                banner(infoMessage, color: .green)
            }

            primaryButton

            secondaryToggle
        }
        .padding(22)
        .background(
            RoundedRectangle(cornerRadius: 30)
                .fill(.ultraThinMaterial)
                .opacity(0.55)
        )
        .overlay(
            RoundedRectangle(cornerRadius: 30)
                .stroke(
                    LinearGradient(
                        colors: [Color.white.opacity(0.18), Color.white.opacity(0.04)],
                        startPoint: .topLeading, endPoint: .bottomTrailing
                    ),
                    lineWidth: 1
                )
        )
        .shadow(color: .black.opacity(0.35), radius: 24, y: 14)
        .opacity(appear ? 1 : 0)
        .offset(y: appear ? 0 : 28)
        .animation(.spring(response: 0.45, dampingFraction: 0.85), value: mode)
    }

    private var modeSwitcher: some View {
        HStack(spacing: 4) {
            switchTab(title: "Sign In", active: !isSignUp) {
                withAnimation { mode = .signIn; clearMessages() }
            }
            switchTab(title: "Create Account", active: isSignUp) {
                withAnimation { mode = .signUp; clearMessages() }
            }
        }
        .padding(4)
        .background(Capsule().fill(Color.white.opacity(0.08)))
    }

    private func switchTab(title: LocalizedStringKey, active: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            Text(title)
                .font(.system(size: 14, weight: .semibold))
                .foregroundColor(active ? .white : .white.opacity(0.6))
                .frame(maxWidth: .infinity)
                .padding(.vertical, 10)
                .background(
                    Capsule().fill(
                        active
                        ? AnyShapeStyle(LinearGradient(
                            colors: [Color(hex: "#A585A0"), Color(hex: "#A79BD0")],
                            startPoint: .leading, endPoint: .trailing))
                        : AnyShapeStyle(Color.clear)
                    )
                )
        }
        .buttonStyle(.plain)
    }

    private var passwordToggle: AnyView {
        AnyView(
            Button {
                showPassword.toggle()
            } label: {
                Image(systemName: showPassword ? "eye.slash.fill" : "eye.fill")
                    .foregroundColor(.white.opacity(0.55))
                    .font(.system(size: 16))
            }
            .buttonStyle(.plain)
        )
    }

    private var primaryButton: some View {
        Button {
            submit()
        } label: {
            ZStack {
                RoundedRectangle(cornerRadius: 20)
                    .fill(
                        LinearGradient(
                            colors: [Color(hex: "#A585A0"), Color(hex: "#A79BD0")],
                            startPoint: .leading, endPoint: .trailing
                        )
                    )
                    .frame(height: 58)
                    .opacity(canSubmit ? 1 : 0.45)
                    .shadow(color: Color(hex: "#A585A0").opacity(canSubmit ? 0.45 : 0), radius: 18, y: 8)

                if isLoading {
                    ProgressView().tint(.white)
                } else {
                    Text(isSignUp ? "Create Account" : "Sign In")
                        .font(.system(size: 18, weight: .semibold))
                        .foregroundColor(.white)
                }
            }
        }
        .buttonStyle(.plain)
        .disabled(isLoading || !canSubmit)
    }

    private var secondaryToggle: some View {
        HStack(spacing: 6) {
            Text(isSignUp ? "Already have an account?" : "New here?")
                .foregroundColor(.white.opacity(0.6))
            Button(isSignUp ? "Sign in" : "Create one") {
                withAnimation { mode = isSignUp ? .signIn : .signUp; clearMessages() }
            }
            .foregroundColor(.white)
            .fontWeight(.semibold)
        }
        .font(.system(size: 14))
    }

    private var legalFootnote: some View {
        VStack(spacing: 8) {
            HStack(spacing: 6) {
                Image(systemName: "lock.fill").font(.system(size: 11, weight: .semibold))
                Text("End-to-end encrypted")
                    .font(.system(size: 12, weight: .semibold))
            }
            .foregroundColor(.white.opacity(0.7))
            .padding(.vertical, 6)
            .padding(.horizontal, 12)
            .background(Capsule().fill(Color.white.opacity(0.08)))

            Text("Your ideas sync across your devices — only you can read them.")
                .font(.system(size: 12))
                .foregroundColor(.white.opacity(0.45))
                .multilineTextAlignment(.center)
                .padding(.horizontal, 10)
        }
        .opacity(appear ? 1 : 0)
    }

    // MARK: - Reusable bits

    private func prompt(_ text: String) -> Text {
        Text(text).foregroundColor(.white.opacity(0.4))
    }

    private func field<Content: View>(
        icon: String,
        placeholder: String,
        trailing: AnyView? = nil,
        @ViewBuilder content: () -> Content
    ) -> some View {
        HStack(spacing: 12) {
            Image(systemName: icon)
                .foregroundColor(.white.opacity(0.55))
                .frame(width: 22)

            content()
                .foregroundColor(.white)
                .tint(Color(hex: "#A79BD0"))

            if let trailing { trailing }
        }
        .padding(.horizontal, 16)
        .frame(height: 56)
        .background(
            RoundedRectangle(cornerRadius: 18)
                .fill(Color.white.opacity(0.07))
                .overlay(
                    RoundedRectangle(cornerRadius: 18)
                        .stroke(Color.white.opacity(0.10), lineWidth: 1)
                )
        )
    }

    private func banner(_ text: String, color: Color) -> some View {
        Text(text)
            .font(.system(size: 14, weight: .semibold))
            .foregroundColor(color.opacity(0.95))
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(12)
            .background(RoundedRectangle(cornerRadius: 14).fill(color.opacity(0.12)))
            .transition(.opacity)
    }

    // MARK: - Actions

    private func clearMessages() {
        errorMessage = nil
        infoMessage = nil
    }

    private func submit() {
        guard canSubmit, !isLoading else { return }
        focusedField = nil
        let e = email.trimmingCharacters(in: .whitespacesAndNewlines)
        let p = password.trimmingCharacters(in: .whitespacesAndNewlines)

        Task { @MainActor in
            isLoading = true
            clearMessages()
            defer { isLoading = false }
            do {
                if isSignUp {
                    try await auth.signUp(email: e, password: p)
                } else {
                    try await auth.signIn(email: e, password: p)
                }
                UINotificationFeedbackGenerator().notificationOccurred(.success)
                // Pull this account's ideas onto this device.
                await IdeaStore.activeStore?.syncFromCloud()
            } catch {
                withAnimation { errorMessage = friendly(error) }
                UINotificationFeedbackGenerator().notificationOccurred(.error)
            }
        }
    }

    private func friendly(_ error: Error) -> String {
        let msg = error.localizedDescription
        if msg.lowercased().contains("invalid login") {
            return "Email or password is incorrect."
        }
        if msg.lowercased().contains("already registered") {
            return "That email already has an account — try signing in."
        }
        return msg
    }
}

// MARK: - Forgot Password popup

struct ForgotPasswordSheet: View {
    let initialEmail: String

    @Environment(\.dismiss) private var dismiss
    @StateObject private var auth = AuthManager.shared

    private enum Step { case email, code }
    @State private var step: Step = .email
    @State private var email = ""
    @State private var code = ""
    @State private var isLoading = false
    @State private var errorMessage: String?
    @FocusState private var focused: Bool

    private var pink: [Color] { [Color(hex: "#A585A0"), Color(hex: "#A79BD0")] }

    private var canSend: Bool {
        email.trimmingCharacters(in: .whitespacesAndNewlines).contains("@") && !isLoading
    }
    private var canVerify: Bool {
        code.trimmingCharacters(in: .whitespacesAndNewlines).count >= 4 && !isLoading
    }

    var body: some View {
        ZStack {
            Rectangle().fill(.ultraThinMaterial).ignoresSafeArea()

            VStack(spacing: 18) {
                Capsule().fill(Color.white.opacity(0.3))
                    .frame(width: 40, height: 5).padding(.top, 12)

                Image(systemName: step == .email ? "lock.rotation" : "envelope.badge.fill")
                    .font(.system(size: 34, weight: .semibold))
                    .foregroundStyle(LinearGradient(colors: pink, startPoint: .leading, endPoint: .trailing))

                Text(step == .email ? "Reset password" : "Enter the code")
                    .font(.system(size: 22, weight: .semibold))
                    .foregroundColor(.white)

                Text(step == .email
                     ? "Enter your account email. We'll send a 6-digit code so you can reset your password right here."
                     : "We sent a 6-digit code to \(email.trimmingCharacters(in: .whitespacesAndNewlines)). Enter it below.")
                    .font(.system(size: 14))
                    .foregroundColor(.white.opacity(0.7))
                    .multilineTextAlignment(.center)
                    .padding(.horizontal, 12)

                if step == .email {
                    field(icon: "envelope.fill") {
                        TextField("", text: $email, prompt: Text("Email").foregroundColor(.white.opacity(0.4)))
                            .textInputAutocapitalization(.never)
                            .keyboardType(.emailAddress)
                            .autocorrectionDisabled()
                            .textContentType(.emailAddress)
                            .foregroundColor(.white)
                            .focused($focused)
                    }
                    errorView
                    primaryButton(title: "Send code", enabled: canSend) { sendCode() }
                } else {
                    field(icon: "number") {
                        TextField("", text: $code, prompt: Text("6-digit code").foregroundColor(.white.opacity(0.4)))
                            .keyboardType(.numberPad)
                            .textContentType(.oneTimeCode)
                            .foregroundColor(.white)
                            .focused($focused)
                    }
                    errorView
                    primaryButton(title: "Verify & continue", enabled: canVerify) { verify() }

                    Button("Use a different email") {
                        withAnimation { step = .email; code = ""; errorMessage = nil }
                    }
                    .font(.system(size: 13, weight: .semibold))
                    .foregroundColor(.white.opacity(0.7))
                }

                Spacer(minLength: 6)
            }
            .padding(.horizontal, 22)
        }
        .onAppear { email = initialEmail }
    }

    @ViewBuilder
    private func field<Content: View>(icon: String, @ViewBuilder content: () -> Content) -> some View {
        HStack(spacing: 12) {
            Image(systemName: icon).foregroundColor(.white.opacity(0.55))
            content()
        }
        .padding(.horizontal, 16)
        .frame(height: 54)
        .background(
            RoundedRectangle(cornerRadius: 18)
                .fill(Color.white.opacity(0.07))
                .overlay(RoundedRectangle(cornerRadius: 18).stroke(Color.white.opacity(0.10), lineWidth: 1))
        )
    }

    @ViewBuilder
    private var errorView: some View {
        if let errorMessage, !errorMessage.isEmpty {
            Text(errorMessage)
                .font(.system(size: 13, weight: .semibold))
                .foregroundColor(.red.opacity(0.95))
                .frame(maxWidth: .infinity, alignment: .leading)
        }
    }

    private func primaryButton(title: LocalizedStringKey, enabled: Bool, action: @escaping () -> Void) -> some View {
        Button(action: action) {
            ZStack {
                RoundedRectangle(cornerRadius: 18)
                    .fill(LinearGradient(colors: pink, startPoint: .leading, endPoint: .trailing))
                    .frame(height: 54)
                    .opacity(enabled ? 1 : 0.45)
                if isLoading { ProgressView().tint(.white) }
                else { Text(title).font(.system(size: 17, weight: .semibold)).foregroundColor(.white) }
            }
        }
        .buttonStyle(.plain)
        .disabled(!enabled)
    }

    private func sendCode() {
        guard canSend else { return }
        focused = false
        let e = email.trimmingCharacters(in: .whitespacesAndNewlines)
        Task { @MainActor in
            isLoading = true; errorMessage = nil
            defer { isLoading = false }
            do {
                try await auth.sendEmailCode(to: e)
                withAnimation { step = .code }
                UINotificationFeedbackGenerator().notificationOccurred(.success)
            } catch {
                withAnimation { errorMessage = friendly(error) }
            }
        }
    }

    private func verify() {
        guard canVerify else { return }
        focused = false
        let e = email.trimmingCharacters(in: .whitespacesAndNewlines)
        let c = code.trimmingCharacters(in: .whitespacesAndNewlines)
        Task { @MainActor in
            isLoading = true; errorMessage = nil
            defer { isLoading = false }
            do {
                try await auth.verifyEmailCode(email: e, code: c)
                UINotificationFeedbackGenerator().notificationOccurred(.success)
                // verifyEmailCode flags password-recovery → the app shows the
                // "set a new password" screen once this sheet closes.
                dismiss()
            } catch {
                withAnimation { errorMessage = "That code didn't work. Check it and try again." }
            }
        }
    }

    private func friendly(_ error: Error) -> String {
        let m = error.localizedDescription.lowercased()
        if m.contains("not found") || m.contains("no user") || m.contains("signups not allowed") {
            return "No account found for that email."
        }
        return error.localizedDescription
    }
}
