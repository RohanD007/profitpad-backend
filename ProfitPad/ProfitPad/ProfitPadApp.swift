import SwiftUI
import CoreData

@main
struct ProfitPadApp: App {

    @StateObject private var ideaStore =
        IdeaStore(context: Persistence.shared.container.viewContext)

    @StateObject private var auth = AuthManager.shared
    @StateObject private var subs = SubscriptionManager.shared
    @StateObject private var localization = LocalizationManager.shared
    @Environment(\.scenePhase) private var scenePhase

    init() {
        LocationManager.shared.startIfNeeded()
        SubscriptionManager.shared.configure()
        Task { await AIService.shared.warmUp() }
    }

    var body: some Scene {
        WindowGroup {
            RootGate()
                .environmentObject(ideaStore)
                .environmentObject(auth)
                .environmentObject(subs)
                // Applied here (not deeper) so the WHOLE app — including auth,
                // onboarding, and every tab — follows the chosen language the
                // instant it changes, no restart needed.
                .environment(\.locale, localization.locale)
                .sheet(isPresented: $subs.isPaywallPresented) { PaywallView() }
                .task {
                    await auth.loadSession()
                    if let uid = auth.userID { subs.identify(uid.uuidString) }
                    await reconcileNotifications()
                }
                .onOpenURL { url in
                    auth.handleIncomingURL(url)
                }
                .onChange(of: scenePhase) { _, phase in
                    // Refresh the auth session whenever the app returns to the
                    // foreground, so it doesn't lapse after being idle for hours.
                    if phase == .active {
                        Task {
                            await auth.loadSession()
                            await reconcileNotifications()
                        }
                    }
                }
        }
    }

    /// Removes notifications for ideas that no longer exist (and obsolete ones),
    /// so a deleted idea can never keep nudging you.
    private func reconcileNotifications() async {
        let ideas = await MainActor.run { ideaStore.history }
        await NotificationManager.shared.reconcileReminders(ideas: ideas)
    }
}

/// Decides whether to show the login screen or the app, based on auth state.
/// Login is required: the app is only reachable once signed in.
private struct RootGate: View {
    @EnvironmentObject var auth: AuthManager
    @EnvironmentObject var ideaStore: IdeaStore

    @AppStorage("hasSeenOnboarding") private var hasSeenOnboarding = false

    /// After login we decide whether the founder must set up their profile (first
    /// time on this account) or it's already known (synced from a prior sign-in).
    private enum FounderGate: Equatable { case checking, needed, done }
    @State private var founderGate: FounderGate = .checking
    @State private var showProfileSavedNote = false

    var body: some View {
        Group {
            if !hasSeenOnboarding {
                OnboardingView {
                    withAnimation(.easeInOut(duration: 0.35)) { hasSeenOnboarding = true }
                }
                .transition(.opacity)
            } else if auth.isPasswordRecovery {
                ResetPasswordView()
                    .transition(.opacity)
            } else if auth.isRestoringSession {
                SplashView()
            } else if auth.isAuthenticated {
                // Registered with email → now gate on the founder profile.
                authenticatedFlow
                    .transition(.opacity)
                    .task(id: auth.userID) { await resolveFounderGate() }
            } else {
                LoginView()
                    .transition(.opacity)
            }
        }
        .animation(.easeInOut(duration: 0.35), value: auth.isAuthenticated)
        .animation(.easeInOut(duration: 0.35), value: auth.isRestoringSession)
        .animation(.easeInOut(duration: 0.35), value: auth.isPasswordRecovery)
        .animation(.easeInOut(duration: 0.35), value: hasSeenOnboarding)
        .animation(.easeInOut(duration: 0.35), value: founderGate)
        // App Lock & Screen Shield: covers content in the app switcher / during
        // screen recording, and requires Face ID to re-enter when enabled.
        .overlay(PrivacyGate())
        // Encryption health check: if this device's cached key doesn't
        // actually decrypt the account's ideas (stale Keychain entry from a
        // password change, another device, etc.), block access to ideas
        // until the user re-enters their password so sync can recover.
        .overlay(PasswordReentryGate())
    }

    @ViewBuilder
    private var authenticatedFlow: some View {
        switch founderGate {
        case .checking:
            SplashView()
        case .needed:
            // First time on this account: require the founder profile before the app.
            FounderProfileView(isOnboarding: true) {
                if let json = ideaStore.founderProfileJSON() {
                    Task { await auth.saveFounderProfile(json) }
                }
                showProfileSavedNote = true
                withAnimation(.easeInOut(duration: 0.35)) { founderGate = .done }
            }
        case .done:
            NavigationStack { ContentView() }
                .task {
                    // Pull the signed-in account's ideas onto this device.
                    await ideaStore.syncFromCloud()
                    LocationManager.shared.startIfNeeded()
                }
                .alert("You're all set", isPresented: $showProfileSavedNote) {
                    Button("Got it", role: .cancel) { }
                } message: {
                    Text("Your Founder Profile is saved to your account. You can change it anytime from the Profile tab → Founder Profile.")
                }
        }
    }

    /// Decides the founder gate after sign-in:
    /// 1) account already has a profile → apply it and go straight in;
    /// 2) no cloud profile but this device has one → push it up, go in;
    /// 3) brand-new account → require the one-time setup.
    private func resolveFounderGate() async {
        guard auth.isAuthenticated else { return }
        founderGate = .checking

        if let json = await auth.fetchFounderProfile() {
            ideaStore.applyFounderProfileJSON(json)
            founderGate = .done
            return
        }
        if ideaStore.hasFounderProfile {
            if let json = ideaStore.founderProfileJSON() {
                await auth.saveFounderProfile(json)
            }
            founderGate = .done
            return
        }
        founderGate = .needed
    }
}

/// Launch / loading screen: the Romiia logo with a glowing pulse and a shine
/// that sweeps across it.
private struct SplashView: View {
    @State private var shine = false
    @State private var pulse = false

    private let logoSize: CGFloat = 140
    private let corner: CGFloat = 32

    var body: some View {
        ZStack {
            LiveBackground().ignoresSafeArea()

            VStack(spacing: 26) {
                ZStack {
                    // Soft colored glow behind the logo.
                    RoundedRectangle(cornerRadius: corner + 6, style: .continuous)
                        .fill(
                            LinearGradient(colors: [Color(hex: "#A585A0"), Color(hex: "#A79BD0")],
                                           startPoint: .topLeading, endPoint: .bottomTrailing)
                        )
                        .frame(width: logoSize, height: logoSize)
                        .blur(radius: 38)
                        .opacity(pulse ? 0.85 : 0.4)

                    // The logo itself, with a sweeping shine.
                    Image("RomiiaLogo")
                        .resizable()
                        .scaledToFit()
                        .frame(width: logoSize, height: logoSize)
                        .clipShape(RoundedRectangle(cornerRadius: corner, style: .continuous))
                        .overlay(shineOverlay)
                        .clipShape(RoundedRectangle(cornerRadius: corner, style: .continuous))
                        .overlay(
                            RoundedRectangle(cornerRadius: corner, style: .continuous)
                                .stroke(Color.white.opacity(0.12), lineWidth: 1)
                        )
                        .shadow(color: Color(hex: "#A585A0").opacity(0.5), radius: 28, y: 10)
                        .scaleEffect(pulse ? 1.03 : 0.97)
                }

                ProgressView()
                    .tint(.white)
                    .scaleEffect(1.1)
            }
        }
        .onAppear {
            withAnimation(.linear(duration: 1.5).repeatForever(autoreverses: false)) {
                shine = true
            }
            withAnimation(.easeInOut(duration: 1.7).repeatForever(autoreverses: true)) {
                pulse = true
            }
        }
    }

    private var shineOverlay: some View {
        GeometryReader { geo in
            let w = geo.size.width
            LinearGradient(
                colors: [.clear, Color.white.opacity(0.7), .clear],
                startPoint: .top, endPoint: .bottom
            )
            .frame(width: w * 0.45)
            .rotationEffect(.degrees(22))
            .offset(x: shine ? w * 1.4 : -w * 1.4)
            .blendMode(.screen)
        }
    }
}
