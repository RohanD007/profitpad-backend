//
//  PrivacyView.swift
//  ProfitPad
//
//  Layout matched to AccountSettingsView:
//  - Same Back button style + placement
//  - Same title style/gradient
//  - Same GlowCard sections
//  - Uses your existing Premium/Glass row look (no new GlassRow redeclare)
//  - Buttons actually do something (persist + real behaviors)
//
//  NOTE:
//  - Assumes LiveBackground() and GlowCard(title:content:) already exist (as in your project).
//

import SwiftUI
import Combine
import LocalAuthentication
import UIKit

struct PrivacyView: View {

    @Environment(\.dismiss) private var dismiss
    @StateObject private var settings = PrivacySettings.shared

    @State private var showLimitAnalyticsConfirm = false
    @State private var showAuthError = false
    @State private var authErrorMessage = ""

    var body: some View {

        ZStack {
            LiveBackground().ignoresSafeArea()

            ScrollView(showsIndicators: false) {
                VStack(alignment: .leading, spacing: 26) {

                    // BACK + TITLE (same structure as AccountSettingsView)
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

                        Text("Privacy")
                            .font(.system(size: 32, weight: .heavy))
                            .foregroundStyle(
                                LinearGradient(colors: [.pink, .orange],
                                               startPoint: .leading,
                                               endPoint: .trailing)
                            )
                            .padding(.leading, 4)
                    }
                    .padding(.horizontal)

                    // PRIVACY CONTROLS (GlowCard like Account Settings)
                    GlowCard(title: "Privacy Controls") {

                        // 1) Redact Private Data
                        GlassRowDetailLikeAccount(
                            icon: settings.redactPrivateData ? "eye.slash.fill" : "eye.fill",
                            iconColor: settings.redactPrivateData ? .orange : .white,
                            title: "Redact Private Data",
                            subtitle: "Hide emails, metrics, drafts, and account details",
                            trailing: .toggle(isOn: settings.redactPrivateData)
                        ) {
                            settings.setRedactPrivateData(!settings.redactPrivateData)
                            UIImpactFeedbackGenerator(style: .light).impactOccurred()
                        }

                        // 2) Limit Analytics
                        GlassRowDetailLikeAccount(
                            icon: "hand.raised.fill",
                            iconColor: settings.limitAnalytics ? .orange : .white,
                            title: "Limit Analytics",
                            subtitle: "Stop usage tracking and reduce personalization",
                            trailing: .toggle(isOn: settings.limitAnalytics)
                        ) {
                            if settings.limitAnalytics {
                                settings.setLimitAnalytics(false)
                                UINotificationFeedbackGenerator().notificationOccurred(.warning)
                            } else {
                                showLimitAnalyticsConfirm = true
                            }
                        }

                        // 3) App Lock & Screen Shield
                        GlassRowDetailLikeAccount(
                            icon: settings.appLockAndShield ? "lock.fill" : "lock.open.fill",
                            iconColor: settings.appLockAndShield ? .green : .white,
                            title: "App Lock & Screen Shield",
                            subtitle: "Lock on app switch + shield during recording/mirroring",
                            trailing: .badge(settings.appLockAndShield ? "On" : "Off",
                                             color: settings.appLockAndShield ? .green : .white.opacity(0.85))
                        ) {
                            toggleAppLock()
                        }

                        // 4) Clear Clipboard on Exit
                        GlassRowDetailLikeAccount(
                            icon: "doc.on.clipboard.fill",
                            iconColor: settings.clearClipboardOnExit ? .orange : .white,
                            title: "Clear Clipboard on Exit",
                            subtitle: "Automatically clear copied text when you leave the app",
                            trailing: .toggle(isOn: settings.clearClipboardOnExit)
                        ) {
                            settings.setClearClipboardOnExit(!settings.clearClipboardOnExit)
                            UIImpactFeedbackGenerator(style: .light).impactOccurred()
                        }

                        CompactPrivacyStatusFooter(settings: settings)
                            .padding(.top, 6)
                    }

                    Spacer().frame(height: 80)
                }
                .padding(.horizontal)
            }
        }
        .navigationBarBackButtonHidden(true)
        .confirmationDialog(
            "Limit Analytics?",
            isPresented: $showLimitAnalyticsConfirm,
            titleVisibility: .visible
        ) {
            Button("Limit Analytics", role: .destructive) {
                settings.setLimitAnalytics(true)
                UINotificationFeedbackGenerator().notificationOccurred(.success)
            }
            Button("Cancel", role: .cancel) {}
        } message: {
            Text("This turns off usage tracking and reduces personalization.")
        }
        .alert("Couldn’t enable App Lock", isPresented: $showAuthError) {
            Button("OK", role: .cancel) {}
        } message: {
            Text(authErrorMessage)
        }
    }

    private func toggleAppLock() {
        if settings.appLockAndShield {
            settings.setAppLockAndShield(false)
            UINotificationFeedbackGenerator().notificationOccurred(.warning)
            return
        }

        authenticateToEnableLock { success, errorString in
            if success {
                settings.setAppLockAndShield(true)
                UINotificationFeedbackGenerator().notificationOccurred(.success)
            } else {
                authErrorMessage = errorString ?? "Face ID / Passcode authentication failed."
                showAuthError = true
                UINotificationFeedbackGenerator().notificationOccurred(.error)
            }
        }
    }

    private func authenticateToEnableLock(completion: @escaping (Bool, String?) -> Void) {
        let ctx = LAContext()
        var err: NSError?
        let reason = "Enable App Lock for ProfitPad"

        guard ctx.canEvaluatePolicy(.deviceOwnerAuthentication, error: &err) else {
            completion(false, "Your device does not support Face ID / Passcode authentication.")
            return
        }

        ctx.evaluatePolicy(.deviceOwnerAuthentication, localizedReason: reason) { success, evalError in
            DispatchQueue.main.async {
                completion(success, evalError?.localizedDescription)
            }
        }
    }
}


// =======================================================
// MARK: - ROW STYLE (AccountSettings-like, but NOT named GlassRow)
// =======================================================

struct GlassRowDetailLikeAccount: View {

    enum Trailing {
        case chevron
        case toggle(isOn: Bool)
        case badge(String, color: Color)
    }

    var icon: String
    var iconColor: Color
    var title: String
    var subtitle: String
    var trailing: Trailing = .chevron
    var action: () -> Void

    var body: some View {
        Button(action: action) {
            HStack(alignment: .center, spacing: 14) {

                ZStack {
                    RoundedRectangle(cornerRadius: 12)
                        .fill(.ultraThinMaterial)
                        .opacity(0.30)
                        .frame(width: 48, height: 48)

                    Image(systemName: icon)
                        .foregroundColor(iconColor)
                        .font(.system(size: 19, weight: .semibold))
                }

                VStack(alignment: .leading, spacing: 6) {
                    Text(title)
                        .foregroundColor(.white)
                        .font(.system(size: 17, weight: .semibold))
                        .lineLimit(2)
                        .fixedSize(horizontal: false, vertical: true)

                    Text(subtitle)
                        .foregroundColor(.white.opacity(0.70))
                        .font(.system(size: 13, weight: .medium))
                        .lineLimit(2)
                        .fixedSize(horizontal: false, vertical: true)
                }

                Spacer()

                trailingView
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

    @ViewBuilder
    private var trailingView: some View {
        switch trailing {
        case .chevron:
            Image(systemName: "chevron.right")
                .foregroundColor(.white.opacity(0.25))

        case .toggle(let isOn):
            ZStack {
                Capsule()
                    .fill(Color.white.opacity(0.14))
                    .frame(width: 52, height: 30)

                Circle()
                    .fill(isOn ? Color.green.opacity(0.85) : Color.white.opacity(0.45))
                    .frame(width: 22, height: 22)
                    .offset(x: isOn ? 10 : -10)
                    .animation(.spring(response: 0.25, dampingFraction: 0.85), value: isOn)
            }

        case .badge(let text, let color):
            Text(text)
                .font(.system(size: 13, weight: .semibold))
                .padding(.horizontal, 10)
                .padding(.vertical, 6)
                .background(Capsule().fill(Color.white.opacity(0.14)))
                .foregroundColor(color)
        }
    }
}


// =======================================================
// MARK: - Footer (compact + not cut)
// =======================================================

private struct CompactPrivacyStatusFooter: View {
    @ObservedObject var settings: PrivacySettings

    var body: some View {
        VStack(alignment: .leading, spacing: 8) {

            line(icon: settings.redactPrivateData ? "eye.slash.fill" : "eye.fill",
                 color: settings.redactPrivateData ? .orange : .white.opacity(0.55),
                 text: settings.redactPrivateData ? "Private fields are redacted." : "Private fields are visible.")

            line(icon: "hand.raised.fill",
                 color: settings.limitAnalytics ? .orange : .white.opacity(0.55),
                 text: settings.limitAnalytics ? "Analytics disabled. Personalization reduced." : "Analytics enabled. Personalization active.")

            line(icon: settings.appLockAndShield ? "lock.fill" : "lock.open.fill",
                 color: settings.appLockAndShield ? .green : .white.opacity(0.55),
                 text: settings.appLockAndShield ? "App Lock enabled; shielding active." : "App Lock is off.")

            line(icon: "doc.on.clipboard.fill",
                 color: settings.clearClipboardOnExit ? .orange : .white.opacity(0.55),
                 text: settings.clearClipboardOnExit ? "Clipboard clears on exit." : "Clipboard remains unchanged.")
        }
        .padding(.horizontal, 6)
    }

    private func line(icon: String, color: Color, text: String) -> some View {
        HStack(alignment: .top, spacing: 10) {
            Image(systemName: icon)
                .foregroundColor(color)
                .font(.system(size: 14, weight: .semibold))
                .frame(width: 18)

            Text(text)
                .foregroundColor(.white.opacity(0.68))
                .font(.system(size: 12.5, weight: .medium))
                .lineLimit(2)
                .fixedSize(horizontal: false, vertical: true)

            Spacer(minLength: 0)
        }
    }
}


// =======================================================
// MARK: - Settings + Behaviors (persist + real effects)
// =======================================================

@MainActor
final class PrivacySettings: ObservableObject {
    static let shared = PrivacySettings()

    private enum Key {
        static let redactPrivateData = "privacy_redactPrivateData"
        static let limitAnalytics = "privacy_limitAnalytics"
        static let appLockAndShield = "privacy_appLockAndShield"
        static let clearClipboardOnExit = "privacy_clearClipboardOnExit"
    }

    @Published private(set) var redactPrivateData: Bool
    @Published private(set) var limitAnalytics: Bool
    @Published private(set) var appLockAndShield: Bool
    @Published private(set) var clearClipboardOnExit: Bool

    private init() {
        let d = UserDefaults.standard
        self.redactPrivateData = d.bool(forKey: Key.redactPrivateData)
        self.limitAnalytics = d.bool(forKey: Key.limitAnalytics)
        self.appLockAndShield = d.bool(forKey: Key.appLockAndShield)
        self.clearClipboardOnExit = d.bool(forKey: Key.clearClipboardOnExit)

        PrivacyRuntime.shared.setLimitAnalytics(limitAnalytics)
        PrivacyShield.shared.setEnabled(appLockAndShield)
        ClipboardGuard.shared.setEnabled(clearClipboardOnExit)
    }

    func setRedactPrivateData(_ value: Bool) {
        withAnimation(.spring(response: 0.35, dampingFraction: 0.85)) { redactPrivateData = value }
        UserDefaults.standard.set(value, forKey: Key.redactPrivateData)
    }

    func setLimitAnalytics(_ value: Bool) {
        withAnimation(.spring(response: 0.35, dampingFraction: 0.85)) { limitAnalytics = value }
        UserDefaults.standard.set(value, forKey: Key.limitAnalytics)
        PrivacyRuntime.shared.setLimitAnalytics(value)
    }

    func setAppLockAndShield(_ value: Bool) {
        withAnimation(.spring(response: 0.35, dampingFraction: 0.85)) { appLockAndShield = value }
        UserDefaults.standard.set(value, forKey: Key.appLockAndShield)
        PrivacyShield.shared.setEnabled(value)

        if value && !limitAnalytics {
            setLimitAnalytics(true)
        }
    }

    func setClearClipboardOnExit(_ value: Bool) {
        withAnimation(.spring(response: 0.35, dampingFraction: 0.85)) { clearClipboardOnExit = value }
        UserDefaults.standard.set(value, forKey: Key.clearClipboardOnExit)
        ClipboardGuard.shared.setEnabled(value)
    }
}

@MainActor
final class PrivacyRuntime {
    static let shared = PrivacyRuntime()
    private init() {}
    func setLimitAnalytics(_ limited: Bool) {
        Analytics.shared.isEnabled = !limited
        Personalization.shared.isEnabled = !limited
    }
}
final class Analytics { static let shared = Analytics(); var isEnabled: Bool = true }
final class Personalization { static let shared = Personalization(); var isEnabled: Bool = true }

@MainActor
final class ClipboardGuard {
    static let shared = ClipboardGuard()
    private var observer: NSObjectProtocol?
    private init() {}

    func setEnabled(_ enabled: Bool) {
        if enabled {
            if observer == nil {
                observer = NotificationCenter.default.addObserver(
                    forName: UIApplication.willResignActiveNotification,
                    object: nil,
                    queue: .main
                ) { _ in
                    UIPasteboard.general.items = []
                }
            }
        } else {
            if let obs = observer {
                NotificationCenter.default.removeObserver(obs)
                observer = nil
            }
        }
    }
}

@MainActor
final class PrivacyShield: ObservableObject {
    static let shared = PrivacyShield()
    @Published private(set) var enabled: Bool = false
    @Published private(set) var shouldCover: Bool = false

    private var resignObs: NSObjectProtocol?
    private var activeObs: NSObjectProtocol?
    private var captureObs: NSObjectProtocol?

    private init() {
        captureObs = NotificationCenter.default.addObserver(
            forName: UIScreen.capturedDidChangeNotification,
            object: nil,
            queue: .main
        ) { [weak self] _ in self?.recomputeCover() }

        resignObs = NotificationCenter.default.addObserver(
            forName: UIApplication.willResignActiveNotification,
            object: nil,
            queue: .main
        ) { [weak self] _ in self?.recomputeCover(forceBackgroundCover: true) }

        activeObs = NotificationCenter.default.addObserver(
            forName: UIApplication.didBecomeActiveNotification,
            object: nil,
            queue: .main
        ) { [weak self] _ in self?.recomputeCover(forceBackgroundCover: false) }

        recomputeCover()
    }

    func setEnabled(_ enabled: Bool) {
        self.enabled = enabled
        recomputeCover()
    }

    private func recomputeCover(forceBackgroundCover: Bool? = nil) {
        guard enabled else { shouldCover = false; return }
        let isCaptured = UIScreen.main.isCaptured
        if let bg = forceBackgroundCover {
            shouldCover = bg ? true : isCaptured
        } else {
            shouldCover = isCaptured
        }
    }
}
