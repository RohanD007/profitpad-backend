//
//  PasswordReentryGate.swift
//  ProfitPad
//
//  Shown whenever AuthManager.needsPasswordReentry is true — this device's
//  cached encryption key doesn't actually decrypt the account's ideas
//  (AuthManager.checkEncryptionHealth runs this check on every launch, not
//  just an explicit sign-in). Re-entering the password here calls the same
//  fetch-and-verify unlockEncryption logic a fresh sign-in uses, so it
//  recovers correctly instead of trusting whatever's cached.
//

import SwiftUI

struct PasswordReentryGate: View {
    @EnvironmentObject var auth: AuthManager
    @State private var password = ""
    @State private var isChecking = false
    @State private var showSignOutConfirm = false

    var body: some View {
        if auth.needsPasswordReentry {
            ZStack {
                Rectangle().fill(.ultraThinMaterial).ignoresSafeArea()
                Color.black.opacity(0.6).ignoresSafeArea()

                VStack(spacing: 18) {
                    Image(systemName: "key.horizontal.fill")
                        .font(.system(size: 40, weight: .semibold))
                        .foregroundStyle(
                            LinearGradient(colors: [Color(hex: "#A585A0"), Color(hex: "#A79BD0")],
                                           startPoint: .leading, endPoint: .trailing)
                        )

                    Text("Unlock your ideas")
                        .font(.system(size: 20, weight: .semibold))
                        .foregroundColor(.white)

                    Text("This device's saved key doesn't match your account. Enter your password to fix it and sync your ideas.")
                        .font(.system(size: 14))
                        .foregroundColor(.white.opacity(0.7))
                        .multilineTextAlignment(.center)
                        .fixedSize(horizontal: false, vertical: true)
                        .padding(.horizontal, 28)

                    SecureField("Password", text: $password)
                        .textContentType(.password)
                        .padding(14)
                        .background(
                            RoundedRectangle(cornerRadius: 14)
                                .fill(Color.white.opacity(0.08))
                        )
                        .overlay(
                            RoundedRectangle(cornerRadius: 14)
                                .stroke(Color.white.opacity(0.14), lineWidth: 1)
                        )
                        .foregroundColor(.white)
                        .padding(.horizontal, 28)

                    if let error = auth.encryptionSyncError {
                        Text(error)
                            .font(.system(size: 13, weight: .semibold))
                            .foregroundColor(.red.opacity(0.9))
                            .multilineTextAlignment(.center)
                            .padding(.horizontal, 28)
                    }

                    Button {
                        submit()
                    } label: {
                        Text(isChecking ? "Checking…" : "Unlock")
                            .font(.system(size: 17, weight: .semibold))
                            .foregroundColor(.white)
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 14)
                            .background(
                                RoundedRectangle(cornerRadius: 16)
                                    .fill(LinearGradient(
                                        colors: [Color(hex: "#A585A0"), Color(hex: "#A79BD0")],
                                        startPoint: .leading, endPoint: .trailing))
                            )
                    }
                    .buttonStyle(.plain)
                    .disabled(password.isEmpty || isChecking)
                    .opacity(password.isEmpty ? 0.5 : 1)
                    .padding(.horizontal, 28)

                    Button {
                        showSignOutConfirm = true
                    } label: {
                        Text("Sign out instead")
                            .font(.system(size: 13, weight: .medium))
                            .foregroundColor(.white.opacity(0.55))
                    }
                    .buttonStyle(.plain)
                    .padding(.top, 4)
                }
                .padding(.vertical, 32)
            }
            .confirmationDialog(
                "Sign out?",
                isPresented: $showSignOutConfirm,
                titleVisibility: .visible
            ) {
                Button("Sign Out", role: .destructive) {
                    Task { try? await auth.signOut() }
                }
                Button("Cancel", role: .cancel) { }
            }
        }
    }

    private func submit() {
        guard !password.isEmpty, !isChecking else { return }
        isChecking = true
        Task {
            let fixed = await auth.resolvePasswordReentry(password: password)
            isChecking = false
            if fixed {
                password = ""
                await IdeaStore.activeStore?.syncFromCloud()
            }
        }
    }
}
