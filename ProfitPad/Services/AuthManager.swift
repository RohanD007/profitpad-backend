import Foundation
import Combine
import UIKit
import Supabase

@MainActor
final class AuthManager: ObservableObject {

    static let shared = AuthManager()

    let client: SupabaseClient

    @Published var userID: UUID?
    @Published var userEmail: String?
    @Published var isAuthenticated = false
    @Published var isRestoringSession = true
    /// True after the user opens a password-reset deep link, so the UI can
    /// present a "set a new password" screen.
    @Published var isPasswordRecovery = false
    /// Set when unlockEncryption() fetches this account's current wrapped key
    /// but the just-entered password fails to unwrap it — meaning the
    /// account's encryption key was changed elsewhere (most likely a password
    /// reset that happened without the old key in memory) and this device
    /// hasn't caught up. Previously this failed completely silently: ideas
    /// kept saving locally but every cloud sync attempt quietly no-op'd
    /// forever with no error anywhere. Surfaced here so the UI (or at least
    /// logging/support) can see it instead of guessing.
    @Published var encryptionSyncError: String?
    /// True when checkEncryptionHealth() finds this device's cached key
    /// doesn't actually decrypt the account's ideas — set on ordinary app
    /// launch (session restore), not just explicit sign-in, since that's the
    /// path a stale Keychain-cached key survives through untouched. The UI
    /// should show a "re-enter your password" prompt while this is true.
    @Published var needsPasswordReentry = false

    /// Deep-link target the Supabase reset email redirects back to.
    static let passwordResetRedirect = URL(string: "profitpad://password-reset")!

    /// Access token used to authenticate backend / ai-proxy calls. Falls back to
    /// the public publishable key when signed out.
    static func accessToken() async -> String {
        if let token = try? await shared.client.auth.session.accessToken {
            return token
        }
        return SupabaseConfig.publishableKey
    }

    private var authListenerTask: Task<Void, Never>?

    private init() {
        self.client = SupabaseClient(
            supabaseURL: URL(string: "https://tlimxxzfirkmxwnbwxrm.supabase.co")!,
            supabaseKey: "sb_publishable_NY2XH04mHRsfciL9ArF5TQ_iUEl6iGc"
        )

        startAuthListener()
    }

    deinit {
        authListenerTask?.cancel()
    }

    // MARK: - Session Bootstrap

    func loadSession() async {
        defer { isRestoringSession = false }

        guard let session = client.auth.currentSession else {
            clearAuthState()
            return
        }

        if session.isExpired {
            do {
                let refreshed = try await client.auth.refreshSession()
                await applyAuthenticatedSession(refreshed)
            } catch {
                // A transient refresh failure (network not ready right after the
                // app resumes from hours of background) must NOT log the user out.
                // Keep them signed in optimistically; the SDK will refresh on its
                // own. Only a real invalid/revoked session signs out (via the
                // auth listener's .signedOut event).
                await applyAuthenticatedSession(session)
                print("refreshSession error (keeping session):", error)
            }
        } else {
            await applyAuthenticatedSession(session)
        }
    }

    func handleIncomingURL(_ url: URL) {
        // The reset email redirects to our dedicated deep link
        // (profitpad://password-reset?code=…). With the PKCE flow the redirect
        // does NOT contain "type=recovery", so we identify a recovery by the
        // redirect path itself. We flip isPasswordRecovery BEFORE exchanging the
        // code so the UI shows the "set a new password" screen instead of
        // dropping the user straight into the app.
        let s = url.absoluteString.lowercased()
        let isRecovery = (url.host?.lowercased() == "password-reset")
            || s.contains("password-reset")
            || s.contains("type=recovery")

        Task { @MainActor in
            if isRecovery { isPasswordRecovery = true }
            do {
                _ = try await client.auth.session(from: url)
            } catch {
                client.auth.handle(url)
            }
            if isRecovery { isPasswordRecovery = true }
        }
    }

    // MARK: - Auth

    func signIn(email: String, password: String) async throws {
        let session = try await client.auth.signIn(
            email: email.trimmingCharacters(in: .whitespacesAndNewlines),
            password: password.trimmingCharacters(in: .whitespacesAndNewlines)
        )

        await applyAuthenticatedSession(session)
        await unlockEncryption(password: password.trimmingCharacters(in: .whitespacesAndNewlines))
    }

    func signUp(email: String, password: String) async throws {
        let response = try await client.auth.signUp(
            email: email.trimmingCharacters(in: .whitespacesAndNewlines),
            password: password.trimmingCharacters(in: .whitespacesAndNewlines)
        )

        guard let session = response.session else {
            throw NSError(
                domain: "AuthManager",
                code: -1,
                userInfo: [
                    NSLocalizedDescriptionKey:
                        "Signup succeeded but no session returned. Disable email confirmation in Supabase."
                ]
            )
        }

        await applyAuthenticatedSession(session)
        await unlockEncryption(password: password.trimmingCharacters(in: .whitespacesAndNewlines))
    }

    func signOut() async throws {
        try await client.auth.signOut()
        clearAuthState()
    }

    func sendPasswordReset(to email: String) async throws {
        let clean = email.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !clean.isEmpty else {
            throw NSError(domain: "AuthManager", code: -30,
                          userInfo: [NSLocalizedDescriptionKey: "Enter your email first."])
        }
        try await client.auth.resetPasswordForEmail(clean, redirectTo: Self.passwordResetRedirect)
    }

    /// Emails a one-time login code (OTP) to an existing account — used for the
    /// in-app "forgot password" flow so the user never has to leave the app.
    func sendEmailCode(to email: String) async throws {
        let clean = email.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !clean.isEmpty, clean.contains("@") else {
            throw NSError(domain: "AuthManager", code: -32,
                          userInfo: [NSLocalizedDescriptionKey: "Enter a valid email first."])
        }
        // shouldCreateUser: false → only sends to accounts that already exist.
        try await client.auth.signInWithOTP(email: clean, shouldCreateUser: false)
    }

    /// Verifies the emailed code. On success a session is established and we flag
    /// password-recovery so the app shows the "set a new password" screen.
    func verifyEmailCode(email: String, code: String) async throws {
        let cleanEmail = email.trimmingCharacters(in: .whitespacesAndNewlines)
        let cleanCode = code.trimmingCharacters(in: .whitespacesAndNewlines)
        guard !cleanCode.isEmpty else {
            throw NSError(domain: "AuthManager", code: -33,
                          userInfo: [NSLocalizedDescriptionKey: "Enter the code from your email."])
        }
        try await client.auth.verifyOTP(email: cleanEmail, token: cleanCode, type: .email)
        isPasswordRecovery = true
    }

    /// Called from the reset-password screen after a recovery deep link opened.
    func completePasswordReset(newPassword: String) async throws {
        let clean = newPassword.trimmingCharacters(in: .whitespacesAndNewlines)
        guard clean.count >= 6 else {
            throw NSError(domain: "AuthManager", code: -31,
                          userInfo: [NSLocalizedDescriptionKey: "Password must be at least 6 characters."])
        }
        _ = try await client.auth.update(user: UserAttributes(password: clean))
        // Re-key encryption to the new password (or start fresh on a new device).
        await rewrapEncryptionKey(newPassword: clean)
        // Keep isPasswordRecovery true so the success screen stays up; the
        // "Continue" button signs out and returns the user to the login page.
    }

    // MARK: - Password

    func changePassword(to newPassword: String) async throws {
        let clean = newPassword.trimmingCharacters(in: .whitespacesAndNewlines)

        guard !clean.isEmpty else {
            throw NSError(
                domain: "AuthManager",
                code: -20,
                userInfo: [NSLocalizedDescriptionKey: "Password cannot be empty."]
            )
        }

        guard isAuthenticated else {
            throw NSError(
                domain: "AuthManager",
                code: -21,
                userInfo: [NSLocalizedDescriptionKey: "You must be logged in to change your password."]
            )
        }

        _ = try await client.auth.update(
            user: UserAttributes(password: clean)
        )

        // Re-wrap the data key with the new password so existing encrypted ideas
        // stay readable.
        await rewrapEncryptionKey(newPassword: clean)
    }

    // MARK: - Listener

    private func startAuthListener() {
        authListenerTask?.cancel()

        authListenerTask = Task { [weak self] in
            guard let self else { return }

            for await change in self.client.auth.authStateChanges {
                guard !Task.isCancelled else { return }

                switch change.event {

                case .initialSession:
                    if let session = change.session {
                        await self.applyAuthenticatedSession(session)
                    } else {
                        self.clearAuthState()
                    }

                case .signedIn, .tokenRefreshed, .userUpdated:
                    if let session = change.session {
                        await self.applyAuthenticatedSession(session)
                    }

                case .signedOut:
                    self.clearAuthState()

                case .passwordRecovery:
                    if let session = change.session {
                        await self.applyAuthenticatedSession(session)
                    }
                    self.isPasswordRecovery = true

                default:
                    break
                }
            }
        }
    }

    // MARK: - Internal State

    private func applyAuthenticatedSession(_ session: Session) async {
        userID = session.user.id
        userEmail = session.user.email
        isAuthenticated = true

        // Load this device's cached data key (no password needed across relaunches).
        EncryptionManager.shared.loadFromKeychain(userID: session.user.id)

        // Runs on EVERY authenticated session — ordinary relaunch included,
        // not just an explicit sign-in — so a Keychain-cached key that's
        // stale relative to the server gets caught here instead of silently
        // staying wrong indefinitely (see checkEncryptionHealth doc comment).
        await checkEncryptionHealth()

        await createProfileIfNeeded()
    }

    private func clearAuthState() {
        userID = nil
        userEmail = nil
        isAuthenticated = false
        isPasswordRecovery = false
        encryptionSyncError = nil
        needsPasswordReentry = false
        EncryptionManager.shared.lock()
    }

    // MARK: - End-to-end encryption key management

    private struct UserKeyRow: Codable {
        let user_id: UUID
        let wrapped_key: String
    }
    private struct UserKeyUpsert: Encodable {
        let user_id: UUID
        let wrapped_key: String
    }

    /// Ensures the data key is available after login. Uses the password to unwrap
    /// (or first-time create) the account's data key. The server only ever sees
    /// the wrapped key — never the password or the raw key.
    ///
    /// IMPORTANT: this deliberately does NOT early-return on
    /// EncryptionManager.shared.isUnlocked. It used to, which was a real bug:
    /// applyAuthenticatedSession() (called right before this, on every sign-in)
    /// already tries EncryptionManager.shared.loadFromKeychain(userID:), which
    /// can resurrect a STALE cached key left over from before this account's
    /// server-side key changed (e.g. a password reset elsewhere). That stale
    /// key made isUnlocked true, so this function bailed out immediately and
    /// never even checked the password the user JUST typed against the
    /// server's CURRENT wrapped key — meaning signing out and back in with the
    /// correct password did nothing, cloud sync silently stayed broken
    /// forever, and there was no error anywhere to explain why. This function
    /// is only called right after an explicit sign-in/sign-up, so it should
    /// always trust the fresh password over any cached key.
    func unlockEncryption(password: String) async {
        guard let userID else { return }
        encryptionSyncError = nil

        // Trim here (not just at call sites) so every caller derives the same
        // key from the "same" password. signIn/signUp trimmed before calling
        // this, but resolvePasswordReentry (the new re-entry prompt) passed
        // the raw SecureField text straight through — a stray leading/
        // trailing space from autofill would silently derive a DIFFERENT key
        // and fail to unwrap even when the password was actually correct.
        let password = password.trimmingCharacters(in: .whitespacesAndNewlines)
        let kek = EncryptionManager.shared.deriveKEK(password: password, userID: userID)

        guard let wrapped = await fetchWrappedKey(userID: userID) else {
            // No key exists for this account yet anywhere — first unlock ever.
            if let made = EncryptionManager.shared.newWrappedDEK(kek: kek) {
                await storeWrappedKey(userID: userID, wrapped: made.wrapped)
                EncryptionManager.shared.activate(dek: made.dek, userID: userID)
            } else {
                encryptionSyncError = "Couldn't set up encryption on this device."
            }
            return
        }

        if let dek = EncryptionManager.shared.unwrapDEK(wrapped: wrapped, kek: kek) {
            EncryptionManager.shared.activate(dek: dek, userID: userID)
        } else {
            // The server's current key doesn't unwrap with this password. Do
            // NOT silently replace it with a fresh one here — this account's
            // key is shared with every other signed-in device (including
            // ones that currently work correctly), so overwriting it without
            // the person's knowledge could orphan ideas that another device
            // is reading fine right now. Surface it instead; recovering means
            // either finding the password that DOES unwrap the existing key,
            // or making an informed choice to start fresh (same tradeoff
            // completePasswordReset already makes explicitly, not silently).
            encryptionSyncError = "This device's encryption key doesn't match your account's current key. Your ideas won't sync until this is resolved."
        }
    }

    /// Runs on every ordinary app launch (session restore) — see
    /// applyAuthenticatedSession — not just explicit sign-in, since that's
    /// exactly the path where a Keychain-cached key from before this
    /// account's server-side key changed elsewhere can keep getting silently
    /// reused forever with zero indication anything's wrong. No password
    /// needed to RUN this check, only to fix it if it fires.
    ///
    /// IMPORTANT: this used to guard on EncryptionManager.shared.isUnlocked
    /// and silently return when it was false — meaning a device that had
    /// NEVER successfully cached a key (nothing in Keychain yet: a fresh
    /// device, a reinstall on a device whose Keychain entry never got
    /// written, or simply a device that predates this account's encryption
    /// being set up) would never trip this check at all. Every save/fetch in
    /// CloudIdeaService also silently no-ops when isUnlocked is false, so the
    /// combination was a dead end with zero error anywhere: ideas saved
    /// locally forever and the app never once asked for the password that
    /// would have fixed it. "Not unlocked yet" now needs the password just as
    /// much as "unlocked with the wrong key" does.
    func checkEncryptionHealth() async {
        guard isAuthenticated else { return }
        guard EncryptionManager.shared.isUnlocked else {
            needsPasswordReentry = true
            return
        }
        needsPasswordReentry = await CloudIdeaService.shared.hasUndecryptableIdeas()
    }

    /// Called from the "re-enter your password" prompt once this fires.
    /// Reuses unlockEncryption's real fetch-and-verify logic instead of
    /// trusting anything cached, then re-checks so the prompt only clears on
    /// an actual, confirmed fix.
    func resolvePasswordReentry(password: String) async -> Bool {
        await unlockEncryption(password: password)
        if encryptionSyncError != nil { return false }
        await checkEncryptionHealth()
        return !needsPasswordReentry
    }

    /// Re-wraps the current data key with a new password (after change/reset). If
    /// the key isn't available (reset on a new device), starts a fresh key.
    func rewrapEncryptionKey(newPassword: String) async {
        guard let userID else { return }
        let kek = EncryptionManager.shared.deriveKEK(password: newPassword, userID: userID)

        if let dek = EncryptionManager.shared.dek,
           let wrapped = EncryptionManager.shared.wrap(dek: dek, with: kek) {
            await storeWrappedKey(userID: userID, wrapped: wrapped)
        } else if let made = EncryptionManager.shared.newWrappedDEK(kek: kek) {
            await storeWrappedKey(userID: userID, wrapped: made.wrapped)
            EncryptionManager.shared.activate(dek: made.dek, userID: userID)
        }
    }

    private func fetchWrappedKey(userID: UUID) async -> String? {
        do {
            let rows: [UserKeyRow] = try await client
                .from("user_keys")
                .select()
                .eq("user_id", value: userID.uuidString)
                .limit(1)
                .execute()
                .value
            return rows.first?.wrapped_key
        } catch {
            print("fetchWrappedKey error:", error)
            return nil
        }
    }

    private func storeWrappedKey(userID: UUID, wrapped: String) async {
        do {
            try await client
                .from("user_keys")
                .upsert(UserKeyUpsert(user_id: userID, wrapped_key: wrapped))
                .execute()
        } catch {
            print("storeWrappedKey error:", error)
        }
    }

    // MARK: - Profile

    private func createProfileIfNeeded() async {
        guard let userID else { return }

        do {
            _ = try await client
                .from("profiles")
                .select()
                .eq("id", value: userID.uuidString)
                .single()
                .execute()

        } catch {
            // Privacy: we do NOT copy the user's email into our own table.
            // (Supabase Auth already holds it for sign-in; we keep no extra copy.)
            let payload = ProfileInsertRow(
                id: userID,
                email: nil,
                phone: nil,
                recovery_email: nil,
                recovery_email_verified: false
            )

            do {
                try await client
                    .from("profiles")
                    .insert(payload)
                    .execute()
            } catch {
                print("createProfileIfNeeded error:", error)
            }
        }
    }

    // MARK: - Recovery Email

    func updateRecoveryEmail(_ email: String) async {
        guard let userID else { return }

        do {
            try await client
                .from("profiles")
                .update(
                    RecoveryEmailUpdateRow(
                        recovery_email: email,
                        recovery_email_verified: false
                    )
                )
                .eq("id", value: userID.uuidString)
                .execute()

        } catch {
            print("updateRecoveryEmail error:", error)
        }
    }

    // MARK: - Founder Profile (synced to the account so a reinstall / new device
    // signed in with the same email is recognized without re-asking).

    /// Returns the account's saved founder-profile JSON, or nil if none is stored.
    func fetchFounderProfile() async -> String? {
        guard let userID else { return nil }
        do {
            let response = try await client
                .from("profiles")
                .select()
                .eq("id", value: userID.uuidString)
                .single()
                .execute()
            let row = try JSONDecoder().decode(ProfileRow.self, from: response.data)
            let fp = row.founder_profile?.trimmingCharacters(in: .whitespacesAndNewlines)
            return (fp?.isEmpty == false) ? fp : nil
        } catch {
            print("fetchFounderProfile error:", error)
            return nil
        }
    }

    /// Saves the founder-profile JSON on the account so every future device sees it.
    func saveFounderProfile(_ json: String) async {
        guard let userID else { return }
        do {
            try await client
                .from("profiles")
                .update(FounderProfileUpdateRow(founder_profile: json))
                .eq("id", value: userID.uuidString)
                .execute()
        } catch {
            print("saveFounderProfile error:", error)
        }
    }

    func fetchRecoveryEmail() async -> (String, Bool) {
        guard let userID else { return ("", false) }

        do {
            let response = try await client
                .from("profiles")
                .select()
                .eq("id", value: userID.uuidString)
                .single()
                .execute()

            let row = try JSONDecoder().decode(ProfileRow.self, from: response.data)

            return (
                row.recovery_email ?? "",
                row.recovery_email_verified
            )

        } catch {
            print("fetchRecoveryEmail error:", error)
            return ("", false)
        }
    }
}

// MARK: - Models

private struct ProfileRow: Codable {
    let id: UUID
    let email: String?
    let phone: String?
    let recovery_email: String?
    let recovery_email_verified: Bool
    let founder_profile: String?
}

private struct FounderProfileUpdateRow: Encodable {
    let founder_profile: String
}

private struct ProfileInsertRow: Encodable {
    let id: UUID
    let email: String?
    let phone: String?
    let recovery_email: String?
    let recovery_email_verified: Bool
}

private struct RecoveryEmailUpdateRow: Encodable {
    let recovery_email: String
    let recovery_email_verified: Bool
}
