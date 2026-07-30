import { createClient } from "@supabase/supabase-js";

// Same Supabase project the iOS app uses (see AuthManager.swift). This is the
// publishable/anon key — it's meant to be shipped client-side (that's what
// "publishable" means); it grants nothing beyond what Row Level Security
// already allows. Every real permission check happens server-side via RLS
// policies and the ai-proxy Edge Function's JWT check.
const SUPABASE_URL = "https://tlimxxzfirkmxwnbwxrm.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_NY2XH04mHRsfciL9ArF5TQ_iUEl6iGc";

export const supabase = createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
  auth: {
    persistSession: true,
    autoRefreshToken: true,
  },
});
