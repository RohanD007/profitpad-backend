//
//  SupabaseConfig.swift
//  ProfitPad
//
//  Created by Rohan  Dengle on 3/16/26.
//

import Foundation

enum SupabaseConfig {
    // `nonisolated` so these immutable constants can be read from any context
    // (e.g. the nonisolated published-page form builder), not just the main actor.
    nonisolated static let projectURL = URL(string: "https://tlimxxzfirkmxwnbwxrm.supabase.co")!

    // The ONLY key that may ship in the client: the public publishable key, which
    // respects Row Level Security. A service_role key must NEVER be embedded in the
    // app (it bypasses RLS and exposes the whole database).
    nonisolated static let publishableKey = "sb_publishable_NY2XH04mHRsfciL9ArF5TQ_iUEl6iGc"
}
