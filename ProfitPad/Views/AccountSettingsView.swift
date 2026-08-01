import SwiftUI

struct AccountSettingsView: View {

    @Environment(\.dismiss) private var dismiss
    @StateObject private var auth = AuthManager.shared
    @EnvironmentObject private var ideaStore: IdeaStore

    @State private var showRecoveryEmail = false
    @State private var showExportData = false
    @State private var showDeleteAccount = false
    @State private var showChangePassword = false
    @State private var showLanguagePicker = false
    @StateObject private var localization = LocalizationManager.shared

    @State private var recoveryEmail: String = ""
    @State private var bannerText: String?
    @State private var bannerIsError = false
    @State private var isExporting = false
    @State private var isDeleting = false
    @State private var showSignOutConfirm = false

    var body: some View {
        ZStack {
            LiveBackground()
                .ignoresSafeArea()

            ScrollView(showsIndicators: false) {
                VStack(alignment: .leading, spacing: 26) {
                    headerSection

                    if let bannerText {
                        statusBanner(text: bannerText, isError: bannerIsError)
                            .padding(.horizontal)
                    }

                    // Persistent (not auto-dismissing) — unlike the banner
                    // above, this stays up until the underlying key mismatch
                    // is actually resolved, since it means your ideas aren't
                    // syncing at all until you fix it. See
                    // AuthManager.unlockEncryption for how this gets set.
                    if let syncError = auth.encryptionSyncError {
                        statusBanner(text: syncError, isError: true)
                            .padding(.horizontal)
                    }

                    if auth.isAuthenticated {
                        GlowCard(title: "Account Security") {
                            GlassRow(
                                icon: "lock.fill",
                                iconColor: .white,
                                title: "Change Password",
                                gradient: [Color(hex: "#A79BD0"), Color(hex: "#A585A0")]
                            ) {
                                showChangePassword = true
                            }

                            GlassRow(
                                icon: "envelope.fill",
                                iconColor: .white,
                                title: "Recovery Email",
                                gradient: [Color(hex: "#7EE8FA"), Color(hex: "#7E70B4")]
                            ) {
                                showRecoveryEmail = true
                            }
                        }
                    } else {
                        signedOutCard
                    }

                    GlowCard(title: "Language") {
                        GlassRow(
                            icon: "globe",
                            iconColor: .white,
                            title: "\(localization.current.endonym) (\(localization.current.english))",
                            gradient: [Color(hex: "#00D1FF"), Color(hex: "#7E70B4")]
                        ) {
                            showLanguagePicker = true
                        }
                    }

                    GlowCard(title: "Data & Permissions") {
                        GlassRow(
                            icon: "arrow.down.circle.fill",
                            iconColor: .white,
                            title: isExporting ? "Preparing export…" : "Export Your Data",
                            gradient: [Color(hex: "#43E97B"), Color(hex: "#38F9D7")]
                        ) {
                            showExportData = true
                        }

                        if auth.isAuthenticated {
                            GlassRow(
                                icon: "rectangle.portrait.and.arrow.right.fill",
                                iconColor: .white,
                                title: "Sign Out",
                                gradient: [Color(hex: "#C0B0DE"), Color(hex: "#7E70B4")]
                            ) {
                                showSignOutConfirm = true
                            }
                        }

                        GlassRow(
                            icon: "trash.fill",
                            iconColor: .red,
                            title: auth.isAuthenticated ? "Delete Account" : "Erase All Data",
                            titleColor: Color(hex: "#FF5A6E"),
                            gradient: [Color(hex: "#FF5A6E"), Color(hex: "#C9184A")]
                        ) {
                            showDeleteAccount = true
                        }
                    }

                    Spacer().frame(height: 80)
                }
                .padding(.horizontal)
            }
        }
        .navigationBarBackButtonHidden(true)
        .task {
            let recovery = await auth.fetchRecoveryEmail()
            recoveryEmail = recovery.0
        }
        .sheet(isPresented: $showRecoveryEmail) {
            recoveryEmailSheet
        }
        .sheet(isPresented: $showExportData) {
            exportDataSheet
        }
        .sheet(isPresented: $showDeleteAccount) {
            deleteAccountSheet
        }
        .sheet(isPresented: $showChangePassword) {
            ChangePasswordView()
                .environmentObject(auth)
                .presentationDetents([.large])
                .presentationDragIndicator(.visible)
                .presentationCornerRadius(28)
        }
        .sheet(isPresented: $showLanguagePicker) {
            LanguagePickerSheet()
                .presentationDetents([.large])
                .presentationDragIndicator(.visible)
                .presentationCornerRadius(28)
        }
        .alert("Sign out?", isPresented: $showSignOutConfirm) {
            Button("Sign Out", role: .destructive) { signOut() }
            Button("Cancel", role: .cancel) {}
        } message: {
            Text("You'll need to sign in again to access your ideas. Your ideas stay saved to your account.")
        }
    }

    private var headerSection: some View {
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

            Text("Account Settings")
                .font(.system(size: 32, weight: .semibold))
                .foregroundStyle(
                    LinearGradient(
                        colors: [Color(hex: "#A79BD0"), Color(hex: "#A585A0")],
                        startPoint: .leading,
                        endPoint: .trailing
                    )
                )
                .padding(.leading, 4)
        }
        .padding(.horizontal)
    }

    private func statusBanner(text: String, isError: Bool) -> some View {
        Text(text)
            .foregroundColor(isError ? .red.opacity(0.92) : .green.opacity(0.92))
            .font(.system(size: 14, weight: .semibold))
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(14)
            .background(
                RoundedRectangle(cornerRadius: 18)
                    .fill((isError ? Color.red : Color.green).opacity(0.12))
            )
            .overlay(
                RoundedRectangle(cornerRadius: 18)
                    .stroke((isError ? Color.red : Color.green).opacity(0.18), lineWidth: 1)
            )
    }

    private var recoveryEmailSheet: some View {
        RecoveryEmailInteractiveSheet(email: $recoveryEmail)
            .environmentObject(auth)
            .modifier(PremiumSheetModifier(title: "Recovery Email"))
    }

    private var signedOutCard: some View {
        GlowCard(title: "Account") {
            VStack(alignment: .leading, spacing: 8) {
                Text("You're not signed in")
                    .foregroundColor(.white)
                    .font(.system(size: 16, weight: .semibold))
                Text("Your ideas and landing pages are saved privately on this device. Sign in from the home screen to sync across devices and manage account security.")
                    .foregroundColor(.white.opacity(0.7))
                    .font(.system(size: 14))
                    .fixedSize(horizontal: false, vertical: true)
            }
            .frame(maxWidth: .infinity, alignment: .leading)
            .padding(4)
        }
    }

    private var exportDataSheet: some View {
        premiumSheet(title: "Export Your Data") {
            VStack(spacing: 14) {
                Text("Export all \(ideaStore.history.count) of your ideas as a JSON file you can save or share.")
                    .foregroundColor(.white.opacity(0.7))
                    .multilineTextAlignment(.center)

                Button {
                    exportData()
                } label: {
                    Text(isExporting ? "Preparing…" : "Start Export")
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
                }
                .disabled(isExporting || ideaStore.history.isEmpty)
                .opacity(ideaStore.history.isEmpty ? 0.5 : 1)
            }
            .padding(.horizontal, 6)
        }
    }

    private var deleteAccountSheet: some View {
        premiumSheet(title: auth.isAuthenticated ? "Delete Account" : "Erase All Data") {
            VStack(spacing: 14) {
                Text(auth.isAuthenticated
                     ? "This signs you out and permanently erases all ideas and landing pages stored on this device. This cannot be undone."
                     : "This permanently erases all ideas and landing pages stored on this device. This cannot be undone.")
                    .foregroundColor(.red.opacity(0.85))
                    .multilineTextAlignment(.center)
                    .fixedSize(horizontal: false, vertical: true)

                Button {
                    performDelete()
                } label: {
                    Text(isDeleting ? "Erasing…" : "Confirm Delete")
                        .frame(maxWidth: .infinity)
                        .padding()
                        .background(Color.red)
                        .cornerRadius(14)
                        .foregroundColor(.white)
                }
                .disabled(isDeleting)
            }
            .padding(.horizontal, 6)
        }
    }

    // MARK: - Actions

    private func showBanner(_ text: String, isError: Bool) {
        withAnimation { bannerText = text; bannerIsError = isError }
        DispatchQueue.main.asyncAfter(deadline: .now() + 3.5) {
            withAnimation { if bannerText == text { bannerText = nil } }
        }
    }

    private func exportData() {
        guard !isExporting else { return }
        isExporting = true
        let ideas = ideaStore.history
        Task { @MainActor in
            defer { isExporting = false }
            let encoder = JSONEncoder()
            encoder.outputFormatting = [.prettyPrinted, .sortedKeys]
            encoder.dateEncodingStrategy = .iso8601
            guard let data = try? encoder.encode(ideas),
                  let json = String(data: data, encoding: .utf8) else {
                showBanner("Couldn't prepare your export. Please try again.", isError: true)
                return
            }
            showExportData = false
            let stamp = ISO8601DateFormatter().string(from: Date()).prefix(10)
            // Let the sheet finish dismissing before presenting the share sheet.
            DispatchQueue.main.asyncAfter(deadline: .now() + 0.4) {
                ShareCardExporter.presentText(json, suggestedName: "Romiia-Export-\(stamp).json")
            }
        }
    }

    private func signOut() {
        Task { @MainActor in
            do {
                try await auth.signOut()
                showBanner("Signed out.", isError: false)
            } catch {
                showBanner("Couldn't sign out. Please try again.", isError: true)
            }
        }
    }

    private func performDelete() {
        guard !isDeleting else { return }
        isDeleting = true
        Task { @MainActor in
            defer { isDeleting = false }
            if auth.isAuthenticated {
                try? await auth.signOut()
            }
            ideaStore.deleteAll()
            LandingPageStore.shared.removeAllSaved()
            showDeleteAccount = false
            dismiss()
        }
    }

    private func premiumSheet(
        title: LocalizedStringKey,
        @ViewBuilder content: @escaping () -> some View
    ) -> some View {
        ZStack {
            LiveBackground().ignoresSafeArea()
            Color.black.opacity(0.28).ignoresSafeArea()

            VStack(spacing: 16) {
                Text(title)
                    .font(.system(size: 26, weight: .semibold))
                    .foregroundStyle(
                        LinearGradient(colors: [Color(hex: "#A79BD0"), Color(hex: "#A585A0")],
                                       startPoint: .leading, endPoint: .trailing)
                    )
                    .padding(.top, 22)

                content()

                Spacer(minLength: 0)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
            .padding(.horizontal, 18)
        }
        .presentationDetents([.large])
        .presentationCornerRadius(28)
        .presentationDragIndicator(.visible)
    }
}

struct RecoveryEmailInteractiveSheet: View {

    @EnvironmentObject private var auth: AuthManager
    @Binding var email: String

    @State private var draftEmail: String = ""
    @State private var banner: Banner?

    var body: some View {
        VStack(spacing: 16) {
            Text("Your recovery email can be used for account recovery and important security notices.")
                .foregroundColor(.white.opacity(0.70))
                .font(.system(size: 14, weight: .medium))
                .fixedSize(horizontal: false, vertical: true)
                .padding(.top, 2)

            if let banner {
                Text(banner.text)
                    .foregroundColor(banner.isError ? .red.opacity(0.9) : .green.opacity(0.9))
                    .font(.system(size: 14, weight: .semibold))
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .padding(.top, 2)
            }

            VStack(alignment: .leading, spacing: 10) {
                HStack {
                    Text("Recovery Email")
                        .foregroundColor(.white.opacity(0.9))
                        .font(.system(size: 16, weight: .semibold))

                    Spacer()

                    Text("Optional")
                        .font(.system(size: 13, weight: .semibold))
                        .padding(.horizontal, 12)
                        .padding(.vertical, 6)
                        .background(Capsule().fill(Color.white.opacity(0.12)))
                        .foregroundColor(.white.opacity(0.72))
                }

                Text(email.isEmpty ? "Not set" : email)
                    .foregroundColor(.white)
                    .font(.system(size: 18, weight: .semibold))
                    .padding(14)
                    .frame(maxWidth: .infinity, alignment: .leading)
                    .background(
                        RoundedRectangle(cornerRadius: 18)
                            .fill(.ultraThinMaterial)
                            .opacity(0.18)
                    )
                    .overlay(
                        RoundedRectangle(cornerRadius: 18)
                            .stroke(Color.white.opacity(0.10), lineWidth: 1)
                    )

                TextField("New recovery email", text: $draftEmail)
                    .textInputAutocapitalization(.never)
                    .keyboardType(.emailAddress)
                    .autocorrectionDisabled()
                    .foregroundColor(.white)
                    .padding(14)
                    .background(
                        RoundedRectangle(cornerRadius: 18)
                            .fill(.ultraThinMaterial)
                            .opacity(0.14)
                    )
                    .overlay(
                        RoundedRectangle(cornerRadius: 18)
                            .stroke(Color.white.opacity(0.10), lineWidth: 1)
                    )
                    .onAppear { draftEmail = email }

                Button {
                    changeEmail()
                } label: {
                    HStack {
                        Spacer()
                        Text("Save Email")
                            .font(.system(size: 18, weight: .semibold))
                        Spacer()
                    }
                    .padding(.vertical, 16)
                    .background(
                        LinearGradient(
                            colors: [Color(hex: "#A79BD0"), Color(hex: "#A585A0")],
                            startPoint: .leading,
                            endPoint: .trailing
                        )
                    )
                    .cornerRadius(18)
                    .foregroundColor(.white)
                }
                .disabled(draftEmail.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)
            }
            .padding(14)
            .background(
                RoundedRectangle(cornerRadius: 22)
                    .fill(.ultraThinMaterial)
                    .opacity(0.14)
            )
            .overlay(
                RoundedRectangle(cornerRadius: 22)
                    .stroke(Color.white.opacity(0.10), lineWidth: 1)
            )

            Spacer(minLength: 10)
        }
        .padding(.horizontal, 14)
    }

    private func changeEmail() {
        let newEmail = draftEmail.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !newEmail.isEmpty else { return }

        Task {
            await auth.updateRecoveryEmail(newEmail)

            await MainActor.run {
                email = newEmail
                banner = Banner(text: "Recovery email updated.", isError: false)
            }
        }
    }

    struct Banner {
        let text: String
        let isError: Bool
    }
}

struct PremiumSheetModifier: ViewModifier {
    let title: LocalizedStringKey

    func body(content: Content) -> some View {
        ZStack {
            LiveBackground().ignoresSafeArea()
            Color.black.opacity(0.28).ignoresSafeArea()

            VStack(spacing: 16) {
                Text(title)
                    .font(.system(size: 26, weight: .semibold))
                    .foregroundStyle(
                        LinearGradient(colors: [Color(hex: "#A79BD0"), Color(hex: "#A585A0")],
                                       startPoint: .leading, endPoint: .trailing)
                    )
                    .padding(.top, 22)

                content

                Spacer(minLength: 0)
            }
            .frame(maxWidth: .infinity, maxHeight: .infinity, alignment: .top)
            .padding(.horizontal, 18)
        }
        .presentationDetents([.large])
        .presentationCornerRadius(28)
        .presentationDragIndicator(.visible)
    }
}

struct GlassRow: View {
    var icon: String
    var iconColor: Color
    // LocalizedStringKey (not String) — same reasoning as GlowCard.title: this
    // is what makes rows like "Change Password" / "Sign Out" actually pick up
    // the selected app language instead of always rendering in English.
    var title: LocalizedStringKey
    var titleColor: Color = .white
    var gradient: [Color] = [Color(hex: "#7E70B4"), Color(hex: "#A585A0")]
    var action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: 14) {
                ZStack {
                    RoundedRectangle(cornerRadius: 14)
                        .fill(
                            LinearGradient(colors: gradient,
                                           startPoint: .topLeading,
                                           endPoint: .bottomTrailing)
                        )
                        .frame(width: 46, height: 46)
                        .shadow(color: gradient.first?.opacity(0.5) ?? .clear, radius: 8, y: 4)

                    Image(systemName: icon)
                        .foregroundColor(.white)
                        .font(.system(size: 19, weight: .semibold))
                }

                Text(title)
                    .foregroundColor(titleColor)
                    .font(.system(size: 17, weight: .semibold))

                Spacer()

                Image(systemName: "chevron.right")
                    .foregroundColor(.white.opacity(0.3))
                    .font(.system(size: 14, weight: .semibold))
            }
            .padding(14)
            .background(
                RoundedRectangle(cornerRadius: 20)
                    .fill(Color.white.opacity(0.05))
                    .overlay(
                        RoundedRectangle(cornerRadius: 20)
                            .stroke(
                                LinearGradient(
                                    colors: [Color.white.opacity(0.16), Color.white.opacity(0.03)],
                                    startPoint: .topLeading, endPoint: .bottomTrailing
                                ),
                                lineWidth: 1
                            )
                    )
            )
        }
        .buttonStyle(.plain)
    }
}
