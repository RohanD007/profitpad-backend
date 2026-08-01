//
//  ChangePasswordView.swift
//  ProfitPad
//
//  Created by Rohan  Dengle on 3/22/26.
//

import SwiftUI

struct ChangePasswordView: View {
    @Environment(\.dismiss) private var dismiss
    @StateObject private var auth = AuthManager.shared

    @State private var newPassword = ""
    @State private var confirmPassword = ""

    @State private var isLoading = false
    @State private var errorText: String?
    @State private var successText: String?

    var body: some View {
        ZStack {
            LiveBackground().ignoresSafeArea()
            Color.black.opacity(0.28).ignoresSafeArea()

            VStack(spacing: 18) {
                Text("Change Password")
                    .font(.system(size: 26, weight: .semibold))
                    .foregroundStyle(
                        LinearGradient(
                            colors: [Color(hex: "#A79BD0"), Color(hex: "#A585A0")],
                            startPoint: .leading,
                            endPoint: .trailing
                        )
                    )
                    .padding(.top, 22)

                Text("Set a new password for your account")
                    .font(.system(size: 15, weight: .semibold))
                    .foregroundColor(.white.opacity(0.72))

                VStack(spacing: 14) {
                    SecureField("New password", text: $newPassword)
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

                    SecureField("Confirm new password", text: $confirmPassword)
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

                if let successText {
                    Text(successText)
                        .font(.system(size: 14, weight: .semibold))
                        .foregroundColor(.green.opacity(0.95))
                        .frame(maxWidth: .infinity, alignment: .leading)
                }

                Button {
                    Task { await submitPasswordChange() }
                } label: {
                    ZStack {
                        RoundedRectangle(cornerRadius: 24)
                            .fill(
                                LinearGradient(
                                    colors: [Color(hex: "#7E70B4"), Color(hex: "#A585A0")],
                                    startPoint: .leading,
                                    endPoint: .trailing
                                )
                            )
                            .frame(height: 62)
                            .shadow(color: Color.black.opacity(0.35), radius: 12, x: 0, y: 8)

                        Text(isLoading ? "Please wait..." : "Update Password")
                            .font(.system(size: 19, weight: .semibold))
                            .foregroundColor(.white)
                    }
                }
                .buttonStyle(.plain)
                .disabled(isLoading || newPasswordTrimmed.isEmpty || confirmPasswordTrimmed.isEmpty)

                Button("Cancel") {
                    dismiss()
                }
                .font(.system(size: 16, weight: .medium))
                .foregroundColor(.white.opacity(0.55))
                .padding(.top, 2)

                Spacer(minLength: 0)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
            .padding(.horizontal, 22)
            .padding(.top, 8)
        }
    }

    private var newPasswordTrimmed: String {
        newPassword.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    private var confirmPasswordTrimmed: String {
        confirmPassword.trimmingCharacters(in: .whitespacesAndNewlines)
    }

    private func submitPasswordChange() async {
        errorText = nil
        successText = nil

        guard newPasswordTrimmed == confirmPasswordTrimmed else {
            errorText = "Passwords do not match."
            return
        }

        guard newPasswordTrimmed.count >= 6 else {
            errorText = "Password must be at least 6 characters."
            return
        }

        isLoading = true
        defer { isLoading = false }

        do {
            try await auth.changePassword(to: newPasswordTrimmed)
            successText = "Password updated successfully."

            try? await Task.sleep(nanoseconds: 900_000_000)
            dismiss()
        } catch {
            errorText = error.localizedDescription
        }
    }
}
