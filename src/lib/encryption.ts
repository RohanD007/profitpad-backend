// Byte-compatible port of ProfitPad/Services/EncryptionManager.swift.
//
// The iOS app end-to-end encrypts every idea's content before it ever leaves
// the device: a per-user Data Encryption Key (DEK) is generated once, wrapped
// with a Key Encryption Key (KEK) derived from the user's password via
// HKDF-SHA256, and only the *wrapped* DEK is stored server-side (`user_keys`
// table) — Supabase itself can never read idea content.
//
// This file reproduces that exact scheme with the Web Crypto API so an idea
// created on iOS is readable on the website (same account, same password) and
// vice versa — genuine cross-platform continuity, not a separate silo.
//
//   KEK  = HKDF-SHA256(ikm: password, salt: userID string, info: "romiia.idea.kek.v1", 32 bytes)
//   wrap = AES-GCM-seal(raw DEK bytes, key: KEK)      -> base64(iv[12] || ciphertext || tag[16])
//   enc  = AES-GCM-seal(JSON plaintext, key: DEK)     -> base64(iv[12] || ciphertext || tag[16])
//
// This "combined" base64 layout matches Swift CryptoKit's `AES.GCM.SealedBox.combined`
// exactly, so ciphertext round-trips between platforms without any conversion.

const INFO = new TextEncoder().encode("romiia.idea.kek.v1");

async function importPasswordAsHKDFKey(password: string): Promise<CryptoKey> {
  return crypto.subtle.importKey("raw", new TextEncoder().encode(password), "HKDF", false, [
    "deriveBits",
  ]);
}

/** Derives the same 32-byte KEK as EncryptionManager.deriveKEK(password:userID:). */
export async function deriveKEK(password: string, userID: string): Promise<CryptoKey> {
  const ikm = await importPasswordAsHKDFKey(password);
  const salt = new TextEncoder().encode(userID);
  const bits = await crypto.subtle.deriveBits(
    { name: "HKDF", hash: "SHA-256", salt, info: INFO },
    ikm,
    256,
  );
  return crypto.subtle.importKey("raw", bits, "AES-GCM", true, ["encrypt", "decrypt"]);
}

function b64ToBytes(b64: string): Uint8Array {
  const bin = atob(b64);
  const out = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
  return out;
}

function bytesToB64(bytes: Uint8Array): string {
  let bin = "";
  for (let i = 0; i < bytes.length; i++) bin += String.fromCharCode(bytes[i]);
  return btoa(bin);
}

/** AES.GCM.seal(...).combined equivalent: 12-byte random IV + ciphertext+tag, base64. */
async function sealCombined(key: CryptoKey, plaintext: Uint8Array): Promise<string> {
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(
    await crypto.subtle.encrypt({ name: "AES-GCM", iv }, key, plaintext as BufferSource),
  );
  const combined = new Uint8Array(iv.length + ct.length);
  combined.set(iv, 0);
  combined.set(ct, iv.length);
  return bytesToB64(combined);
}

async function openCombined(key: CryptoKey, combinedB64: string): Promise<Uint8Array> {
  const combined = b64ToBytes(combinedB64);
  const iv = combined.slice(0, 12);
  const ct = combined.slice(12);
  const plain = await crypto.subtle.decrypt({ name: "AES-GCM", iv }, key, ct as BufferSource);
  return new Uint8Array(plain);
}

/** Matches EncryptionManager.wrap(dek:with:). */
export async function wrapDEK(dek: CryptoKey, kek: CryptoKey): Promise<string> {
  const raw = new Uint8Array(await crypto.subtle.exportKey("raw", dek));
  return sealCombined(kek, raw);
}

/** Matches EncryptionManager.unwrapDEK(wrapped:kek:). */
export async function unwrapDEK(wrapped: string, kek: CryptoKey): Promise<CryptoKey> {
  const raw = await openCombined(kek, wrapped);
  return crypto.subtle.importKey("raw", raw as BufferSource, "AES-GCM", true, [
    "encrypt",
    "decrypt",
  ]);
}

/** Generates a brand-new random DEK, wrapped with the given KEK — first-login case. */
export async function newWrappedDEK(kek: CryptoKey): Promise<{ dek: CryptoKey; wrapped: string }> {
  const dek = await crypto.subtle.generateKey({ name: "AES-GCM", length: 256 }, true, [
    "encrypt",
    "decrypt",
  ]);
  const wrapped = await wrapDEK(dek, kek);
  return { dek, wrapped };
}

/** Matches EncryptionManager.encrypt(_:) — idea JSON -> ciphertext. */
export async function encryptContent(dek: CryptoKey, plaintext: string): Promise<string> {
  return sealCombined(dek, new TextEncoder().encode(plaintext));
}

/** Matches EncryptionManager.decrypt(_:) — ciphertext -> idea JSON. */
export async function decryptContent(dek: CryptoKey, ciphertextB64: string): Promise<string> {
  const bytes = await openCombined(dek, ciphertextB64);
  return new TextDecoder().decode(bytes);
}
