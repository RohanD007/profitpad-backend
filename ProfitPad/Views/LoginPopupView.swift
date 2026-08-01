//
//  LoginPopupView.swift
//  ProfitPad
//
//  Created by Rohan  Dengle on 3/20/26.
//

import SwiftUI

struct LoginPopupView: View {

    var onSuccess: () -> Void

    @Environment(\.dismiss) private var dismiss
    @StateObject private var auth = AuthManager.shared

    @State private var email = ""
    @State private var password = ""

    @State private var isLoading = false
    @State private var error: String?

    var body: some View {
        ZStack {
            // Background blur
            Rectangle()
                .fill(.ultraThinMaterial)
                .ignoresSafeArea()

            VStack(spacing: 20) {

                Text("Login")
                    .font(.system(size: 28, weight: .semibold))
                    .foregroundColor(.white)

                VStack(spacing: 12) {

                    TextField("Email", text: $email)
                        .textInputAutocapitalization(.never)
                        .padding()
                        .background(.ultraThinMaterial)
                        .cornerRadius(14)
                        .foregroundColor(.white)

                    SecureField("Password", text: $password)
                        .padding()
                        .background(.ultraThinMaterial)
                        .cornerRadius(14)
                        .foregroundColor(.white)
                }

                Button {
                    login()
                } label: {
                    Text(isLoading ? "Loading..." : "LOG IN")
                        .frame(maxWidth: .infinity)
                        .padding()
                        .background(
                            LinearGradient(
                                colors: [Color(hex: "#A79BD0"), Color(hex: "#A585A0")],
                                startPoint: .leading,
                                endPoint: .trailing
                            )
                        )
                        .cornerRadius(14)
                        .foregroundColor(.white)
                        .font(.system(size: 18, weight: .semibold))
                }

                if let error {
                    Text(error)
                        .foregroundColor(.red)
                }

                Button {
                    // TODO: signup flow later
                } label: {
                    Text("Not a member? Sign up")
                        .foregroundColor(.white.opacity(0.7))
                }

                Button {
                    dismiss()
                } label: {
                    Text("Cancel")
                        .foregroundColor(.white.opacity(0.5))
                }
            }
            .padding()
            .background(
                RoundedRectangle(cornerRadius: 24)
                    .fill(Color.black.opacity(0.85))
            )
            .padding()
        }
        .presentationDetents([.medium])
    }

    private func login() {
        Task {
            isLoading = true
            error = nil

            do {
                try await auth.signIn(email: email, password: password)
                dismiss()
                onSuccess()
            } catch {
                self.error = error.localizedDescription
            }

            isLoading = false
        }
    }
}
