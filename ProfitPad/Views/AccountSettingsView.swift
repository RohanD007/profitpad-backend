//
//  AccountSettingsView.swift
//  ProfitPad
//
//  FULL FILE (updated for your local testing):
//  - Manage Login Devices: interactive list with expand + swipe + long-press + sign-out that actually updates UI
//  - Recovery Email: interactive + “Change Email” triggers a verification request to your LOCAL API
//  - Uses your local server base URL (edit IP/port as needed)
//  - No OTP flow included (per your instruction)
//
//  IMPORTANT (Info.plist for LOCAL HTTP + Local Network):
//  1) NSLocalNetworkUsageDescription (allow LAN access)
//  2) NSAppTransportSecurity -> NSAllowsArbitraryLoads = true (for http:// during dev)
//
//  NOTE: LiveBackground() + GlowCard assumed to exist in your project.
//

import SwiftUI

// MARK: - LOCAL API

enum API {
    // ✅ Change this if your IP/port changes
    static let baseURL = URL(string: "http://192.168.68.149:3000")!

    static func post(_ path: String, json: [String: Any]) async throws {
        let url = baseURL.appendingPathComponent(path)

        var req = URLRequest(url: url)
        req.httpMethod = "POST"
        req.setValue("application/json", forHTTPHeaderField: "Content-Type")
        req.httpBody = try JSONSerialization.data(withJSONObject: json, options: [])

        let (_, resp) = try await URLSession.shared.data(for: req)
        guard let http = resp as? HTTPURLResponse, (200...299).contains(http.statusCode) else {
            throw URLError(.badServerResponse)
        }
    }
}

final class RecoveryEmailAPI {
    /// Local stub endpoint you created: POST /v1/account/recovery-email/send-verification
    static func sendVerification(to email: String) async throws {
        // Your stub server currently ignores payload; still send for realism.
        try await API.post("v1/account/recovery-email/send-verification", json: ["email": email])
    }
}

// MARK: - VIEW

struct AccountSettingsView: View {

    @Environment(\.dismiss) private var dismiss

    // SHEET STATES
    @State private var showManageDevices = false
    @State private var showRecoveryEmail = false
    @State private var showExportData = false
    @State private var showDeleteAccount = false

    // ✅ Demo sessions — replace with real backend data later
    @State private var devices: [LoginDevice] = [
        .init(displayName: "iPhone 15 Pro", platform: .iOS, status: .activeNow, lastActiveText: "Active", isCurrentDevice: true),
        .init(displayName: "Pixel 8 Pro", platform: .android, status: .recent, lastActiveText: "Last active 2 days ago", isCurrentDevice: false),
        .init(displayName: "Windows PC", platform: .windows, status: .activeNow, lastActiveText: "Active", isCurrentDevice: false),
        .init(displayName: "Chrome • Web Session", platform: .web, status: .recent, lastActiveText: "Last active 1 hr ago", isCurrentDevice: false)
    ]

    @State private var expandedDeviceID: UUID?

    @State private var confirmAction: ConfirmAction?
    @State private var showConfirmDialog = false

    // Recovery Email (demo state)
    @State private var recoveryEmail: String = "rohandengle007@gmail.com"
    @State private var isRecoveryEmailVerified: Bool = false

    var body: some View {
        ZStack {
            LiveBackground()
                .ignoresSafeArea()

            ScrollView(showsIndicators: false) {
                VStack(alignment: .leading, spacing: 26) {

                    // BACK + TITLE (no background)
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
                            .font(.system(size: 32, weight: .heavy))
                            .foregroundStyle(
                                LinearGradient(colors: [.pink, .orange],
                                               startPoint: .leading,
                                               endPoint: .trailing)
                            )
                            .padding(.leading, 4)
                    }
                    .padding(.horizontal)

                    // ACCOUNT SECURITY
                    GlowCard(title: "Account Security") {

                        PremiumDeviceRow(
                            deviceCountText: "\(devices.count) session\(devices.count == 1 ? "" : "s") • Secure"
                        ) {
                            showManageDevices = true
                        }

                        GlassRow(
                            icon: "envelope.fill",
                            iconColor: .white,
                            title: "Recovery Email"
                        ) {
                            showRecoveryEmail = true
                        }
                    }

                    // DATA & PERMISSIONS
                    GlowCard(title: "Data & Permissions") {

                        GlassRow(
                            icon: "arrow.down.circle.fill",
                            iconColor: .white,
                            title: "Export Your Data"
                        ) {
                            showExportData = true
                        }

                        GlassRow(
                            icon: "trash.fill",
                            iconColor: .red,
                            title: "Delete Account",
                            titleColor: .red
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
        .sheet(isPresented: $showManageDevices) { ManageDevicesSheet }
        .sheet(isPresented: $showRecoveryEmail) { RecoveryEmailSheet }
        .sheet(isPresented: $showExportData) { ExportDataSheet }
        .sheet(isPresented: $showDeleteAccount) { DeleteAccountSheet }
    }

    // MARK: - SHEETS

    private var ManageDevicesSheet: some View {
        premiumSheet(title: "Manage Login Devices") {
            List {
                Section {
                    HStack {
                        Text("Signed in on \(devices.count) session\(devices.count == 1 ? "" : "s")")
                            .foregroundColor(.white.opacity(0.85))
                            .font(.system(size: 15, weight: .medium))
                        Spacer()
                        Text("Secure")
                            .font(.system(size: 13, weight: .semibold))
                            .padding(.horizontal, 10)
                            .padding(.vertical, 5)
                            .background(Capsule().fill(Color.white.opacity(0.14)))
                            .foregroundColor(.white.opacity(0.9))
                    }
                    .padding(.vertical, 2)
                    .listRowInsets(.init(top: 8, leading: 8, bottom: 8, trailing: 8))
                    .listRowBackground(Color.clear)
                    .listRowSeparator(.hidden)
                }

                Section {
                    ForEach(devices) { device in
                        VStack(spacing: 6) {
                            PressableRow {
                                withAnimation(.spring(response: 0.32, dampingFraction: 0.85)) {
                                    expandedDeviceID = (expandedDeviceID == device.id) ? nil : device.id
                                }
                                UIImpactFeedbackGenerator(style: .light).impactOccurred()
                            } label: { isPressed in
                                DeviceRow(
                                    device: device,
                                    isExpanded: expandedDeviceID == device.id,
                                    isPressed: isPressed
                                )
                            }

                            if expandedDeviceID == device.id {
                                DeviceDetailsCard(device: device) {
                                    // Sign out from details button (immediate UI update)
                                    if !device.isCurrentDevice {
                                        signOut(device)
                                    }
                                }
                                .transition(.opacity.combined(with: .move(edge: .top)))
                            }
                        }
                        .listRowInsets(.init(top: 6, leading: 8, bottom: 6, trailing: 8))
                        .listRowSeparator(.hidden)
                        .listRowBackground(Color.clear)

                        // Long-press actions
                        .contextMenu {
                            if device.isCurrentDevice {
                                Button(role: .cancel) {} label: {
                                    Label("This is your current device", systemImage: "checkmark.seal.fill")
                                }
                            } else {
                                Button {
                                    confirmAction = .signOut(device)
                                    showConfirmDialog = true
                                } label: {
                                    Label("Sign out session", systemImage: "rectangle.portrait.and.arrow.right")
                                }

                                Button {
                                    confirmAction = .rename(device)
                                    showConfirmDialog = true
                                } label: {
                                    Label("Rename", systemImage: "pencil")
                                }

                                Button(role: .destructive) {
                                    confirmAction = .remove(device)
                                    showConfirmDialog = true
                                } label: {
                                    Label("Remove", systemImage: "trash")
                                }
                            }
                        }

                        // Swipe actions
                        .swipeActions(edge: .trailing, allowsFullSwipe: false) {
                            if !device.isCurrentDevice {
                                Button(role: .destructive) {
                                    confirmAction = .signOut(device)
                                    showConfirmDialog = true
                                } label: {
                                    Label("Sign Out", systemImage: "rectangle.portrait.and.arrow.right")
                                }

                                Button {
                                    confirmAction = .rename(device)
                                    showConfirmDialog = true
                                } label: {
                                    Label("Rename", systemImage: "pencil")
                                }
                                .tint(.gray)
                            }
                        }
                    }
                }

                Section {
                    Button {
                        confirmAction = .signOutAllOthers
                        showConfirmDialog = true
                    } label: {
                        Text("Sign Out All Other Sessions")
                            .frame(maxWidth: .infinity)
                            .padding(.vertical, 14)
                            .background(
                                RoundedRectangle(cornerRadius: 18)
                                    .fill(Color.white.opacity(0.14))
                            )
                            .foregroundColor(.white)
                            .font(.system(size: 16, weight: .semibold))
                    }
                    .buttonStyle(.plain)
                    .listRowInsets(.init(top: 10, leading: 8, bottom: 18, trailing: 8))
                    .listRowBackground(Color.clear)
                    .listRowSeparator(.hidden)
                }
            }
            .listStyle(.plain)
            .scrollContentBackground(.hidden)
            .padding(.horizontal, 6)
            .padding(.bottom, 14)
            .confirmationDialog(
                confirmAction?.title ?? "Confirm",
                isPresented: $showConfirmDialog,
                titleVisibility: .visible
            ) {
                if let action = confirmAction {
                    switch action {
                    case .signOut(let device):
                        Button("Sign Out", role: .destructive) { signOut(device) }
                        Button("Cancel", role: .cancel) {}

                    case .remove(let device):
                        Button("Remove", role: .destructive) { remove(device) }
                        Button("Cancel", role: .cancel) {}

                    case .rename(let device):
                        Button("Rename to “Work \(device.displayName)”") { rename(device, to: "Work \(device.displayName)") }
                        Button("Cancel", role: .cancel) {}

                    case .signOutAllOthers:
                        Button("Sign Out All Others", role: .destructive) { signOutAllOthers() }
                        Button("Cancel", role: .cancel) {}
                    }
                } else {
                    Button("OK", role: .cancel) {}
                }
            }
        }
    }

    private var RecoveryEmailSheet: some View {
        RecoveryEmailInteractiveSheet(
            email: $recoveryEmail,
            isVerified: $isRecoveryEmailVerified
        )
        .modifier(PremiumSheetModifier(title: "Recovery Email"))
    }

    private var ExportDataSheet: some View {
        premiumSheet(title: "Export Your Data") {
            VStack(spacing: 14) {
                Text("You can download your ProfitPad data as a secure ZIP file.")
                    .foregroundColor(.white.opacity(0.7))

                Button(action: {}) {
                    Text("Start Export")
                        .frame(maxWidth: .infinity)
                        .padding()
                        .background(
                            LinearGradient(colors: [.pink, .orange],
                                           startPoint: .leading,
                                           endPoint: .trailing)
                        )
                        .cornerRadius(14)
                        .foregroundColor(.white)
                }
            }
            .padding(.horizontal, 6)
        }
    }

    private var DeleteAccountSheet: some View {
        premiumSheet(title: "Delete Account") {
            VStack(spacing: 14) {
                Text("This action is permanent and cannot be undone.")
                    .foregroundColor(.red.opacity(0.8))

                Button(action: {}) {
                    Text("Confirm Delete")
                        .frame(maxWidth: .infinity)
                        .padding()
                        .background(Color.red)
                        .cornerRadius(14)
                        .foregroundColor(.white)
                }
            }
            .padding(.horizontal, 6)
        }
    }

    // MARK: - DEVICE ACTIONS (UI demo behavior)

    private func signOut(_ device: LoginDevice) {
        withAnimation(.spring(response: 0.35, dampingFraction: 0.85)) {
            devices = devices.map {
                if $0.id == device.id {
                    var d = $0
                    d.status = .signedOut
                    d.lastActiveText = "Signed out just now"
                    return d
                }
                return $0
            }
        }
        UINotificationFeedbackGenerator().notificationOccurred(.success)
    }

    private func remove(_ device: LoginDevice) {
        withAnimation(.spring(response: 0.35, dampingFraction: 0.85)) {
            devices.removeAll { $0.id == device.id }
            if expandedDeviceID == device.id { expandedDeviceID = nil }
        }
        UINotificationFeedbackGenerator().notificationOccurred(.success)
    }

    private func rename(_ device: LoginDevice, to newName: String) {
        withAnimation(.spring(response: 0.35, dampingFraction: 0.85)) {
            devices = devices.map {
                if $0.id == device.id {
                    var d = $0
                    d.displayName = newName
                    return d
                }
                return $0
            }
        }
        UIImpactFeedbackGenerator(style: .light).impactOccurred()
    }

    private func signOutAllOthers() {
        withAnimation(.spring(response: 0.35, dampingFraction: 0.85)) {
            devices = devices.map {
                if !$0.isCurrentDevice {
                    var d = $0
                    d.status = .signedOut
                    d.lastActiveText = "Signed out just now"
                    return d
                }
                return $0
            }
        }
        UINotificationFeedbackGenerator().notificationOccurred(.success)
    }

    // MARK: - PREMIUM SHEET TEMPLATE (GLASS BLUR)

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
                    .padding(.top, 24) // ✅ prevents title clipping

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

// MARK: - RECOVERY EMAIL INTERACTIVE SHEET

struct RecoveryEmailInteractiveSheet: View {

    @Binding var email: String
    @Binding var isVerified: Bool

    @State private var draftEmail: String = ""
    @State private var isSending = false
    @State private var banner: Banner?

    var body: some View {
        VStack(spacing: 16) {

            // Warning / status card
            if !isVerified {
                HStack(spacing: 12) {
                    Image(systemName: "exclamationmark.triangle.fill")
                        .foregroundColor(.orange.opacity(0.95))
                        .font(.system(size: 18, weight: .semibold))

                    Text("Your recovery email is not verified. Verify it to prevent account lockout.")
                        .foregroundColor(.white.opacity(0.85))
                        .font(.system(size: 14, weight: .semibold))
                        .fixedSize(horizontal: false, vertical: true)

                    Spacer()
                }
                .padding(14)
                .background(
                    RoundedRectangle(cornerRadius: 18)
                        .fill(Color.orange.opacity(0.14))
                )
                .overlay(
                    RoundedRectangle(cornerRadius: 18)
                        .stroke(Color.orange.opacity(0.22), lineWidth: 1)
                )
            }

            Text("Your recovery email helps secure your account and regain access if you’re locked out.")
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

                    Text(isVerified ? "Verified" : "Not Verified")
                        .font(.system(size: 13, weight: .semibold))
                        .padding(.horizontal, 12)
                        .padding(.vertical, 6)
                        .background(Capsule().fill((isVerified ? Color.green : Color.orange).opacity(0.16)))
                        .foregroundColor((isVerified ? Color.green : Color.orange).opacity(0.95))
                }

                // Current email display
                Text(email)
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

                // Change email input (inline, no OTP)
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

                // Actions
                Button {
                    Task { await changeEmailAndSendVerification() }
                } label: {
                    HStack {
                        Spacer()
                        if isSending {
                            ProgressView().tint(.white)
                        } else {
                            Text("Change Email")
                                .font(.system(size: 18, weight: .heavy))
                        }
                        Spacer()
                    }
                    .padding(.vertical, 16)
                    .background(
                        LinearGradient(colors: [.pink, .orange],
                                       startPoint: .leading,
                                       endPoint: .trailing)
                    )
                    .cornerRadius(18)
                    .foregroundColor(.white)
                }
                .disabled(isSending || draftEmail.trimmingCharacters(in: .whitespacesAndNewlines).isEmpty)

                Button {
                    Task { await resendVerification() }
                } label: {
                    HStack(spacing: 10) {
                        Image(systemName: "paperplane.fill")
                        Text("Resend verification email")
                            .font(.system(size: 16, weight: .semibold))
                    }
                    .padding(.vertical, 14)
                    .frame(maxWidth: .infinity)
                    .background(
                        RoundedRectangle(cornerRadius: 18)
                            .fill(Color.white.opacity(0.10))
                    )
                    .foregroundColor(.white.opacity(0.9))
                }
                .disabled(isSending)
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

    private func changeEmailAndSendVerification() async {
        let newEmail = draftEmail.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !newEmail.isEmpty else { return }

        isSending = true
        banner = nil
        defer { isSending = false }

        // In your real app, you'd call an endpoint to update the recovery email first.
        // For local testing, we update state and then request verification.
        email = newEmail
        isVerified = false

        do {
            try await RecoveryEmailAPI.sendVerification(to: newEmail)
            banner = Banner(text: "Verification email sent.", isError: false)
            UIImpactFeedbackGenerator(style: .light).impactOccurred()
        } catch {
            banner = Banner(text: "Could not send verification email. Please try again.", isError: true)
            UINotificationFeedbackGenerator().notificationOccurred(.error)
        }
    }

    private func resendVerification() async {
        isSending = true
        banner = nil
        defer { isSending = false }

        do {
            try await RecoveryEmailAPI.sendVerification(to: email)
            banner = Banner(text: "Verification email sent.", isError: false)
            UIImpactFeedbackGenerator(style: .light).impactOccurred()
        } catch {
            banner = Banner(text: "Could not send verification email. Please try again.", isError: true)
            UINotificationFeedbackGenerator().notificationOccurred(.error)
        }
    }

    struct Banner {
        let text: String
        let isError: Bool
    }
}

// MARK: - PREMIUM SHEET MODIFIER (to reuse the same styling)

struct PremiumSheetModifier: ViewModifier {
    let title: String

    func body(content: Content) -> some View {
        ZStack {
            Rectangle()
                .fill(.ultraThinMaterial)
                .ignoresSafeArea()

            VStack(spacing: 14) {
                Text(title)
                    .font(.title2.bold())
                    .foregroundColor(.white)
                    .padding(.top, 24) // ✅ prevents clipping

                content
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

// MARK: - DEVICE UI

struct DeviceRow: View {
    var device: LoginDevice
    var isExpanded: Bool
    var isPressed: Bool

    var body: some View {
        HStack(spacing: 12) {

            ZStack {
                RoundedRectangle(cornerRadius: 14)
                    .fill(.ultraThinMaterial)
                    .opacity(0.25)
                    .frame(width: 44, height: 44)

                Image(systemName: device.platform.sfSymbol)
                    .foregroundColor(.white.opacity(0.9))
                    .font(.system(size: 18, weight: .semibold))
            }

            VStack(alignment: .leading, spacing: 6) {

                HStack(spacing: 8) {
                    Text(device.displayName)
                        .foregroundColor(.white)
                        .font(.system(size: 16, weight: .semibold))
                        .lineLimit(1)

                    if device.isCurrentDevice {
                        Text("This device")
                            .font(.system(size: 12, weight: .semibold))
                            .padding(.horizontal, 8)
                            .padding(.vertical, 3)
                            .background(Capsule().fill(Color.white.opacity(0.14)))
                            .foregroundColor(.white.opacity(0.9))
                    }
                }

                HStack(spacing: 10) {

                    Text(device.platform.displayName) // ✅ software label only (no version number)
                        .font(.system(size: 12, weight: .semibold))
                        .padding(.horizontal, 10)
                        .padding(.vertical, 4)
                        .background(Capsule().fill(Color.white.opacity(0.12)))
                        .foregroundColor(.white.opacity(0.85))

                    HStack(spacing: 8) {
                        StatusDot(status: device.status)
                        Text(device.lastActiveText)
                            .foregroundColor(.white.opacity(0.75))
                            .font(.system(size: 13, weight: .medium))
                            .lineLimit(1)
                    }
                }
            }

            Spacer()

            Image(systemName: isExpanded ? "chevron.down" : "chevron.right")
                .foregroundColor(.white.opacity(0.35))
        }
        .padding(.horizontal, 14)
        .padding(.vertical, 12)
        .background(
            RoundedRectangle(cornerRadius: 18)
                .fill(.ultraThinMaterial)
                .opacity(isExpanded ? 0.22 : 0.14)
        )
        .overlay(
            RoundedRectangle(cornerRadius: 18)
                .stroke(Color.white.opacity(isExpanded ? 0.16 : 0.08), lineWidth: 1)
        )
        .scaleEffect(isPressed ? 0.98 : 1.0)
        .animation(.spring(response: 0.25, dampingFraction: 0.85), value: isPressed)
    }
}

struct DeviceDetailsCard: View {
    var device: LoginDevice
    var signOutAction: () -> Void

    var body: some View {
        VStack(alignment: .leading, spacing: 12) {

            HStack {
                Text("Device Details")
                    .foregroundColor(.white)
                    .font(.system(size: 15, weight: .semibold))
                Spacer()
                Text(device.platform.displayName) // ✅ software label only
                    .foregroundColor(.white.opacity(0.75))
                    .font(.system(size: 13, weight: .medium))
            }

            Divider().overlay(Color.white.opacity(0.12))

            HStack {
                VStack(alignment: .leading, spacing: 6) {
                    Text("Status")
                        .foregroundColor(.white.opacity(0.6))
                        .font(.system(size: 12, weight: .semibold))

                    HStack(spacing: 8) {
                        StatusDot(status: device.status)
                        Text(device.statusLabel)
                            .foregroundColor(.white.opacity(0.85))
                            .font(.system(size: 14, weight: .medium))
                    }
                }

                Spacer()

                if !device.isCurrentDevice {
                    Button {
                        signOutAction()
                    } label: {
                        Text("Sign Out")
                            .padding(.horizontal, 14)
                            .padding(.vertical, 10)
                            .background(
                                RoundedRectangle(cornerRadius: 14)
                                    .fill(Color.white.opacity(0.14))
                            )
                            .foregroundColor(.white)
                            .font(.system(size: 14, weight: .semibold))
                    }
                    .buttonStyle(.plain)
                }
            }

            Text("Tip: Swipe a session to sign out or rename it. Long-press a session for more actions.")
                .foregroundColor(.white.opacity(0.55))
                .font(.system(size: 12, weight: .medium))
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

struct StatusDot: View {
    var status: LoginDevice.Status

    var body: some View {
        Circle()
            .fill(status.dotColor)
            .frame(width: 7, height: 7)
            .shadow(color: status.dotColor.opacity(0.35), radius: 6)
    }
}

// MARK: - PRESSABLE ROW

struct PressableRow<Content: View>: View {
    var action: () -> Void
    @ViewBuilder var label: (_ isPressed: Bool) -> Content

    @State private var isPressed = false

    var body: some View {
        Button {
            action()
        } label: {
            label(isPressed)
        }
        .buttonStyle(.plain)
        .simultaneousGesture(
            DragGesture(minimumDistance: 0)
                .onChanged { _ in
                    if !isPressed { isPressed = true }
                }
                .onEnded { _ in
                    isPressed = false
                }
        )
    }
}

// MARK: - MODELS

struct LoginDevice: Identifiable, Equatable {

    enum Platform: String {
        case iOS, iPadOS, android, macOS, windows, linux, web, unknown

        var sfSymbol: String {
            switch self {
            case .iOS: return "iphone"
            case .iPadOS: return "ipad"
            case .android: return "smartphone"
            case .macOS: return "laptopcomputer"
            case .windows: return "desktopcomputer"
            case .linux: return "terminal"
            case .web: return "globe"
            case .unknown: return "questionmark.circle"
            }
        }

        var displayName: String {
            switch self {
            case .iOS: return "iOS"
            case .iPadOS: return "iPadOS"
            case .android: return "Android"
            case .macOS: return "macOS"
            case .windows: return "Windows"
            case .linux: return "Linux"
            case .web: return "Web"
            case .unknown: return "Unknown"
            }
        }
    }

    enum Status {
        case activeNow
        case recent
        case signedOut

        var dotColor: Color {
            switch self {
            case .activeNow: return .green.opacity(0.9)
            case .recent: return .orange.opacity(0.9)
            case .signedOut: return .gray.opacity(0.7)
            }
        }

        var label: String {
            switch self {
            case .activeNow: return "Active now"
            case .recent: return "Recently active"
            case .signedOut: return "Signed out"
            }
        }
    }

    let id: UUID
    var displayName: String
    var platform: Platform
    var status: Status
    var lastActiveText: String
    var isCurrentDevice: Bool

    init(id: UUID = UUID(),
         displayName: String,
         platform: Platform,
         status: Status,
         lastActiveText: String,
         isCurrentDevice: Bool) {
        self.id = id
        self.displayName = displayName
        self.platform = platform
        self.status = status
        self.lastActiveText = lastActiveText
        self.isCurrentDevice = isCurrentDevice
    }

    var statusLabel: String { status.label }
}

enum ConfirmAction {
    case signOut(LoginDevice)
    case remove(LoginDevice)
    case rename(LoginDevice)
    case signOutAllOthers

    var title: String {
        switch self {
        case .signOut(let d): return "Sign out \(d.displayName)?"
        case .remove(let d): return "Remove \(d.displayName) from the list?"
        case .rename(let d): return "Rename \(d.displayName)?"
        case .signOutAllOthers: return "Sign out all other sessions?"
        }
    }
}

// MARK: - EXISTING ROWS

struct GlassRow: View {
    var icon: String
    var iconColor: Color
    var title: String
    var titleColor: Color = .white
    var action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(spacing: 14) {

                ZStack {
                    RoundedRectangle(cornerRadius: 12)
                        .fill(.ultraThinMaterial)
                        .opacity(0.3)
                        .frame(width: 48, height: 48)

                    Image(systemName: icon)
                        .foregroundColor(iconColor)
                        .font(.system(size: 20))
                }

                Text(title)
                    .foregroundColor(titleColor)
                    .font(.system(size: 17, weight: .semibold))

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

struct PremiumDeviceRow: View {
    var deviceCountText: String = "3 sessions • Secure"
    var action: () -> Void

    @State private var isPressed = false

    var body: some View {
        Button(action: action) {
            HStack(spacing: 14) {

                ZStack {
                    RoundedRectangle(cornerRadius: 14)
                        .fill(
                            LinearGradient(
                                colors: [.pink.opacity(0.65), .orange.opacity(0.65)],
                                startPoint: .topLeading,
                                endPoint: .bottomTrailing
                            )
                        )
                        .frame(width: 50, height: 50)
                        .shadow(color: .pink.opacity(isPressed ? 0.55 : 0.35),
                                radius: isPressed ? 18 : 10)

                    Image(systemName: "key.fill")
                        .foregroundColor(.white)
                        .font(.system(size: 22, weight: .bold))
                }

                VStack(alignment: .leading, spacing: 6) {
                    Text("Manage Login Devices")
                        .font(.system(size: 17, weight: .semibold))
                        .foregroundColor(.white)

                    Text(deviceCountText)
                        .font(.system(size: 13, weight: .medium))
                        .padding(.horizontal, 10)
                        .padding(.vertical, 4)
                        .background(Capsule().fill(Color.white.opacity(0.16)))
                        .foregroundColor(.white.opacity(0.85))
                }

                Spacer()

                Image(systemName: "chevron.right")
                    .foregroundColor(.white.opacity(0.55))
                    .offset(x: isPressed ? 6 : 0)
            }
            .padding()
            .background(
                RoundedRectangle(cornerRadius: 22)
                    .fill(
                        LinearGradient(
                            colors: [
                                Color.white.opacity(isPressed ? 0.26 : 0.20),
                                Color.white.opacity(isPressed ? 0.12 : 0.08)
                            ],
                            startPoint: .topLeading,
                            endPoint: .bottomTrailing
                        )
                    )
                    .background(
                        RoundedRectangle(cornerRadius: 22)
                            .fill(.ultraThinMaterial)
                    )
                    .overlay(
                        RoundedRectangle(cornerRadius: 22)
                            .stroke(Color.white.opacity(isPressed ? 0.18 : 0.10), lineWidth: 1)
                    )
                    .shadow(color: .black.opacity(isPressed ? 0.35 : 0.25),
                            radius: isPressed ? 18 : 10, y: isPressed ? 10 : 6)
            )
        }
        .scaleEffect(isPressed ? 0.97 : 1)
        .animation(.spring(response: 0.32, dampingFraction: 0.78), value: isPressed)
        .buttonStyle(.plain)
        .pressAction {
            isPressed = true
        } onRelease: {
            isPressed = false
        }
    }
}

// MARK: - PRESS HELPER

extension View {
    func pressAction(onPress: @escaping () -> Void,
                     onRelease: @escaping () -> Void) -> some View {
        self.simultaneousGesture(
            DragGesture(minimumDistance: 0)
                .onChanged { _ in onPress() }
                .onEnded { _ in onRelease() }
        )
    }
}
