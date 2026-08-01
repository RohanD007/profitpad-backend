//
//  CloudIdeaService.swift
//  ProfitPad
//
//  Created by Rohan  Dengle on 3/19/26.
//

import Foundation
import Supabase

// Only non-sensitive metadata is stored in clear. All idea content lives in the
// encrypted `enc` blob, which the server cannot read (end-to-end encrypted).
struct CloudIdeaRow: Codable, Identifiable {
    let id: UUID
    let user_id: UUID
    let style_seed: Int64
    let is_favorite: Bool
    let enc: String?
    let created_at: Date?
    let updated_at: Date?
}

// The actual idea content — JSON-encoded then AES-GCM encrypted before upload.
struct EncIdeaContent: Codable {
    let title: String
    let tagline: String
    let problem: String
    let advantage: String
    let ideaDescription: String
    let monetization: [String]
    let actions: [String]
    let platforms: [String]
    let tags: [String]
    let score: Int
    let monetizationPotential: Int
    let potential: Int
    let nextStep: String
    let isPatentSafe: Bool
}

@MainActor
final class CloudIdeaService {
    static let shared = CloudIdeaService()
    private init() {}

    private let client = AuthManager.shared.client

    // MARK: - Validation (waitlist signups + visit tracking)

    struct SignupRow: Decodable, Identifiable {
        let email: String
        let created_at: String?
        var id: String { email + (created_at ?? "") }
    }

    /// Injects a waitlist email-capture form + visit tracking into a published
    /// landing page, so the founder can measure real demand before building.
    nonisolated static func withValidationForm(html: String, ideaID: UUID) -> String {
        let sb = SupabaseConfig.projectURL.absoluteString
        let key = SupabaseConfig.publishableKey
        let idea = ideaID.uuidString
        let block = """
        <style id="__romiia_cta">
        #romiia-cta{position:relative;z-index:99999;max-width:520px;margin:48px auto;padding:26px 22px;border-radius:22px;background:rgba(10,10,18,.72);backdrop-filter:blur(16px);-webkit-backdrop-filter:blur(16px);border:1px solid rgba(255,255,255,.14);font-family:system-ui,-apple-system,sans-serif;color:#fff;text-align:center;box-shadow:0 20px 60px rgba(0,0,0,.45)}
        #romiia-cta h3{margin:0 0 6px;font-size:22px;font-weight:800}
        #romiia-cta p{margin:0 0 16px;opacity:.72;font-size:14px}
        #romiia-form{display:flex;gap:8px}
        #romiia-email{flex:1;padding:13px 15px;border-radius:13px;border:1px solid rgba(255,255,255,.16);background:rgba(255,255,255,.06);color:#fff;font-size:15px;outline:none}
        #romiia-submit{padding:13px 20px;border:0;border-radius:13px;background:linear-gradient(90deg,#7E70B4,#A585A0);color:#fff;font-weight:800;font-size:15px;cursor:pointer}
        #romiia-ok{display:none;font-weight:800;color:#7CFFB0;font-size:16px}
        </style>
        <section id="romiia-cta">
          <h3>Want early access?</h3>
          <p>Join the waitlist and be first in line.</p>
          <form id="romiia-form"><input id="romiia-email" type="email" placeholder="you@email.com" required><button id="romiia-submit" type="submit">Join</button></form>
          <div id="romiia-ok">🎉 You're on the list — talk soon.</div>
        </section>
        <div style="text-align:center;padding:20px 16px 34px;font-family:system-ui,-apple-system,sans-serif">
          <a href="https://romiia.app" target="_blank" rel="noopener" style="color:rgba(255,255,255,.5);font-size:12px;font-weight:600;text-decoration:none;letter-spacing:.3px">✦ Made with Romiia</a>
        </div>
        <script>
        (function(){
          var SB="\(sb)",KEY="\(key)",IDEA="\(idea)";
          function post(t,b){return fetch(SB+"/rest/v1/"+t,{method:"POST",headers:{"apikey":KEY,"Authorization":"Bearer "+KEY,"Content-Type":"application/json","Prefer":"return=minimal"},body:JSON.stringify(b)});}
          try{post("landing_visits",{idea_id:IDEA});}catch(e){}
          var f=document.getElementById("romiia-form");
          if(f){f.addEventListener("submit",function(e){e.preventDefault();var em=(document.getElementById("romiia-email")||{}).value||"";function done(){var fm=document.getElementById("romiia-form");if(fm)fm.style.display="none";var ok=document.getElementById("romiia-ok");if(ok)ok.style.display="block";}post("signups",{idea_id:IDEA,email:em}).then(done).catch(done);});}
        })();
        </script>
        """
        if let r = html.range(of: "</body>", options: [.caseInsensitive, .backwards]) {
            return html.replacingCharacters(in: r, with: block + "</body>")
        }
        return html + block
    }

    /// All waitlist signups for an idea (RLS only returns the owner's).
    func fetchSignups(ideaID: UUID) async -> [SignupRow] {
        do {
            let rows: [SignupRow] = try await client
                .from("signups")
                .select("email,created_at")
                .eq("idea_id", value: ideaID.uuidString)
                .order("created_at", ascending: false)
                .execute()
                .value
            return rows
        } catch {
            return []
        }
    }

    /// Approximate visit count for an idea's published page.
    func fetchVisitCount(ideaID: UUID) async -> Int {
        struct V: Decodable { let idea_id: UUID? }
        do {
            let rows: [V] = try await client
                .from("landing_visits")
                .select("idea_id")
                .eq("idea_id", value: ideaID.uuidString)
                .execute()
                .value
            return rows.count
        } catch {
            return 0
        }
    }

    /// Uploads the landing-page HTML to a public Storage bucket and returns its
    /// public URL (a real, shareable live link). Requires a PUBLIC bucket named
    /// "landing-pages" in Supabase Storage.
    func publishLandingPage(id: UUID, html: String) async throws -> URL {
        // Upload via the raw Storage REST endpoint so we can FORCE the
        // Content-Type: text/html header — that's what Supabase serves the object
        // as, and it's what makes the browser render the page instead of showing
        // the raw code. A unique filename avoids any stale-object content-type.
        let stamp = Int(Date().timeIntervalSince1970)
        let path = "\(id.uuidString)-\(stamp).html"
        let token = (try? await client.auth.session.accessToken) ?? SupabaseConfig.publishableKey

        let uploadURL = SupabaseConfig.projectURL
            .appendingPathComponent("storage/v1/object/landing-pages/\(path)")
        var req = URLRequest(url: uploadURL)
        req.httpMethod = "POST"
        req.setValue("Bearer \(token)", forHTTPHeaderField: "Authorization")
        req.setValue(SupabaseConfig.publishableKey, forHTTPHeaderField: "apikey")
        req.setValue("text/html; charset=utf-8", forHTTPHeaderField: "Content-Type")
        req.setValue("true", forHTTPHeaderField: "x-upsert")
        req.setValue("3600", forHTTPHeaderField: "cache-control")
        req.httpBody = Data(html.utf8)

        let (data, resp) = try await URLSession.shared.data(for: req)
        if let http = resp as? HTTPURLResponse, !(200...299).contains(http.statusCode) {
            let body = String(data: data, encoding: .utf8) ?? ""
            throw NSError(domain: "Publish", code: http.statusCode,
                          userInfo: [NSLocalizedDescriptionKey: "\(http.statusCode): \(body.prefix(200))"])
        }
        // Return the Edge Function URL (not the raw storage URL). Supabase Storage
        // serves .html as text/plain on this project, so the browser would show
        // code. The `app` Edge Function re-serves the file with the correct
        // text/html header so it always RENDERS. Deploy the function once (see
        // supabase/functions/app/index.ts).
        var comps = URLComponents(
            url: SupabaseConfig.projectURL.appendingPathComponent("functions/v1/app"),
            resolvingAgainstBaseURL: false
        )
        comps?.queryItems = [URLQueryItem(name: "f", value: path)]
        if let functionURL = comps?.url {
            return functionURL
        }
        // Fallback (shouldn't happen): raw storage URL.
        return SupabaseConfig.projectURL
            .appendingPathComponent("storage/v1/object/public/landing-pages/\(path)")
    }

    func saveToCloud(_ idea: Idea) async {
        guard let userID = AuthManager.shared.userID else { return }
        // Only sync when the encryption key is available — never upload plaintext.
        guard EncryptionManager.shared.isUnlocked else { return }

        let content = EncIdeaContent(
            title: idea.title,
            tagline: idea.tagline,
            problem: idea.problem,
            advantage: idea.advantage,
            ideaDescription: idea.ideaDescription,
            monetization: idea.monetization,
            actions: idea.actions,
            platforms: idea.platforms,
            tags: idea.tags,
            score: idea.score,
            monetizationPotential: idea.monetizationPotential,
            potential: idea.potential,
            nextStep: idea.nextStep,
            isPatentSafe: idea.isPatentSafe
        )

        guard let plain = try? JSONEncoder().encode(content),
              let enc = EncryptionManager.shared.encrypt(plain) else { return }

        let row = CloudIdeaRow(
            id: idea.id,
            user_id: userID,
            style_seed: Int64(bitPattern: idea.styleSeed),
            is_favorite: idea.isFavorite,
            enc: enc,
            created_at: idea.date,
            updated_at: Date()
        )

        do {
            try await client.from("ideas").upsert(row).execute()
        } catch {
            print("saveToCloud error:", error)
        }
    }

    func fetchIdeas() async -> [Idea] {
        guard let userID = AuthManager.shared.userID else { return [] }
        guard EncryptionManager.shared.isUnlocked else { return [] }

        do {
            let rows: [CloudIdeaRow] = try await client
                .from("ideas")
                .select()
                .eq("user_id", value: userID.uuidString)
                .order("created_at", ascending: false)
                .execute()
                .value

            return rows.compactMap { row -> Idea? in
                guard let enc = row.enc,
                      let data = EncryptionManager.shared.decrypt(enc),
                      let c = try? JSONDecoder().decode(EncIdeaContent.self, from: data)
                else { return nil }   // skip rows we can't decrypt (e.g. legacy/foreign)

                return Idea(
                    id: row.id,
                    title: c.title,
                    tagline: c.tagline,
                    problem: c.problem,
                    advantage: c.advantage,
                    ideaDescription: c.ideaDescription,
                    monetization: c.monetization,
                    actions: c.actions,
                    platforms: c.platforms,
                    tags: c.tags,
                    score: c.score,
                    potential: c.potential,
                    monetizationPotential: c.monetizationPotential,
                    nextStep: c.nextStep,
                    date: row.created_at ?? Date(),
                    isFavorite: row.is_favorite,
                    isPatentSafe: c.isPatentSafe,
                    styleSeed: UInt64(bitPattern: row.style_seed),
                    posterImagesBase64: nil,
                    posterPNGBase64: nil
                )
            }
        } catch {
            print("fetchIdeas error:", error)
            return []
        }
    }

    /// Best-effort health check for whether THIS device's cached encryption
    /// key still matches what's actually on the server. fetchIdeas() above
    /// silently skips any row it can't decrypt (so a real account with ideas
    /// can look identical to an empty one when the key is stale — exactly
    /// what happened after a Keychain-cached key from before a password
    /// change kept getting silently reused across app relaunches, with zero
    /// error anywhere). This is what lets the app catch that on an ORDINARY
    /// launch, not just an explicit sign-in — no password needed to run this
    /// check, only to fix it once it fires.
    func hasUndecryptableIdeas() async -> Bool {
        guard let userID = AuthManager.shared.userID else { return false }
        guard EncryptionManager.shared.isUnlocked else { return false }

        struct EncOnlyRow: Decodable { let enc: String? }
        do {
            let rows: [EncOnlyRow] = try await client
                .from("ideas")
                .select("enc")
                .eq("user_id", value: userID.uuidString)
                .execute()
                .value
            guard !rows.isEmpty else { return false }
            let anyDecrypt = rows.contains { row in
                guard let enc = row.enc else { return false }
                return EncryptionManager.shared.decrypt(enc) != nil
            }
            // The account has rows, but this device's key opened NONE of
            // them — that's a mismatch, not an empty account.
            return !anyDecrypt
        } catch {
            return false
        }
    }

    func deleteIdea(_ ideaID: UUID) async {
        guard let userID = AuthManager.shared.userID else { return }

        do {
            try await client
                .from("ideas")
                .delete()
                .eq("id", value: ideaID.uuidString)
                .eq("user_id", value: userID.uuidString)
                .execute()
        } catch {
            print("deleteIdea error:", error)
        }
    }

    func updateFavorite(ideaID: UUID, isFavorite: Bool) async {
        guard let userID = AuthManager.shared.userID else { return }

        struct FavoriteUpdate: Encodable {
            let is_favorite: Bool
        }

        do {
            try await client
                .from("ideas")
                .update(FavoriteUpdate(is_favorite: isFavorite))
                .eq("id", value: ideaID.uuidString)
                .eq("user_id", value: userID.uuidString)
                .execute()
        } catch {
            print("updateFavorite error:", error)
        }
    }
}
