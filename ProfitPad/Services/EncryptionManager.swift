//
//  EncryptionManager.swift
//  ProfitPad
//
//  End-to-end encryption for synced idea content.
//
//  Design (zero-knowledge to the server):
//  • Each account has a random 256-bit Data Encryption Key (DEK).
//  • The DEK is wrapped (encrypted) by a Key-Encryption-Key (KEK) derived from
//    the user's password (HKDF-SHA256, salted with the user id).
//  • Only the *wrapped* DEK is stored in the cloud (user_keys table). The server
//    never sees the password or the raw DEK, so it can't read idea content.
//  • Idea content is encrypted with the DEK (AES-GCM) before upload.
//  • The raw DEK is cached in the device Keychain after login so it survives
//    relaunches without re-entering the password. Changing the password only
//    re-wraps the same DEK, so existing ciphertext stays readable.
//

import Foundation
import CryptoKit
import Security

@MainActor
final class EncryptionManager {
    static let shared = EncryptionManager()
    private init() {}

    /// The active data key. When nil, encrypted sync is unavailable.
    private(set) var dek: SymmetricKey?

    var isUnlocked: Bool { dek != nil }

    // MARK: - Key derivation / wrapping

    func deriveKEK(password: String, userID: UUID) -> SymmetricKey {
        let ikm = SymmetricKey(data: Data(password.utf8))
        // IMPORTANT: Swift's UUID.uuidString is always UPPERCASE
        // ("550E8400-..."), but Supabase/Postgres (and the website's
        // deriveKEK, which salts with the raw user.id straight from the JS
        // SDK) always use lowercase ("550e8400-..."). Those are different
        // salt bytes, which HKDF turns into a completely different key even
        // with the exact same password — this was the actual reason a
        // correct password still failed to unwrap the account's key: this
        // device was deriving a different KEK than whatever platform
        // (the website) created the wrapped key. Lowercasing here matches
        // the website's convention so both platforms derive the same key.
        let salt = Data(userID.uuidString.lowercased().utf8)
        let info = Data("romiia.idea.kek.v1".utf8)
        return HKDF<SHA256>.deriveKey(
            inputKeyMaterial: ikm,
            salt: salt,
            info: info,
            outputByteCount: 32
        )
    }

    /// Creates a brand-new random DEK and returns it wrapped with the KEK (base64).
    func newWrappedDEK(kek: SymmetricKey) -> (dek: SymmetricKey, wrapped: String)? {
        let dek = SymmetricKey(size: .bits256)
        guard let wrapped = wrap(dek: dek, with: kek) else { return nil }
        return (dek, wrapped)
    }

    func wrap(dek: SymmetricKey, with kek: SymmetricKey) -> String? {
        let raw = dek.withUnsafeBytes { Data($0) }
        guard let sealed = try? AES.GCM.seal(raw, using: kek),
              let combined = sealed.combined else { return nil }
        return combined.base64EncodedString()
    }

    func unwrapDEK(wrapped: String, kek: SymmetricKey) -> SymmetricKey? {
        guard let data = Data(base64Encoded: wrapped),
              let box = try? AES.GCM.SealedBox(combined: data),
              let raw = try? AES.GCM.open(box, using: kek) else { return nil }
        return SymmetricKey(data: raw)
    }

    // MARK: - Content encryption

    func encrypt(_ plaintext: Data) -> String? {
        guard let dek,
              let sealed = try? AES.GCM.seal(plaintext, using: dek),
              let combined = sealed.combined else { return nil }
        return combined.base64EncodedString()
    }

    func decrypt(_ base64: String) -> Data? {
        guard let dek,
              let data = Data(base64Encoded: base64),
              let box = try? AES.GCM.SealedBox(combined: data),
              let plain = try? AES.GCM.open(box, using: dek) else { return nil }
        return plain
    }

    // MARK: - Session lifecycle

    /// Loads a previously cached DEK for this device (no password needed).
    @discardableResult
    func loadFromKeychain(userID: UUID) -> Bool {
        guard let raw = Self.keychainRead(account: Self.account(userID)) else { return false }
        dek = SymmetricKey(data: raw)
        return true
    }

    func activate(dek: SymmetricKey, userID: UUID) {
        self.dek = dek
        let raw = dek.withUnsafeBytes { Data($0) }
        Self.keychainWrite(account: Self.account(userID), data: raw)
    }

    /// Clears the in-memory key (called on sign out). The Keychain copy stays so
    /// the same user re-logging in on this device unlocks instantly.
    func lock() {
        dek = nil
    }

    // MARK: - Keychain

    private static func account(_ userID: UUID) -> String { "romiia.dek.\(userID.uuidString)" }

    private static func keychainWrite(account: String, data: Data) {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: "com.romiia.dek",
            kSecAttrAccount as String: account
        ]
        SecItemDelete(query as CFDictionary)
        var add = query
        add[kSecValueData as String] = data
        add[kSecAttrAccessible as String] = kSecAttrAccessibleAfterFirstUnlockThisDeviceOnly
        SecItemAdd(add as CFDictionary, nil)
    }

    private static func keychainRead(account: String) -> Data? {
        let query: [String: Any] = [
            kSecClass as String: kSecClassGenericPassword,
            kSecAttrService as String: "com.romiia.dek",
            kSecAttrAccount as String: account,
            kSecReturnData as String: true,
            kSecMatchLimit as String: kSecMatchLimitOne
        ]
        var out: AnyObject?
        let status = SecItemCopyMatching(query as CFDictionary, &out)
        guard status == errSecSuccess else { return nil }
        return out as? Data
    }
}
