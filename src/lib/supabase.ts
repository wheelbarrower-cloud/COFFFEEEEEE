import { createClient, type SupabaseClient } from "@supabase/supabase-js";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** True when Supabase keys are set. Without them the app runs on sample data. */
export const backendOn = Boolean(url && key);

let client: SupabaseClient | null = null;

/** Browser-only Supabase client (sessions are kept in the browser). */
export function sb(): SupabaseClient {
  if (!backendOn) throw new Error("Supabase is not configured");
  if (typeof window === "undefined") throw new Error("Supabase client is browser-only");
  client ??= createClient(url!, key!, {
    auth: { persistSession: true, autoRefreshToken: true, detectSessionInUrl: true, flowType: "pkce" },
  });
  return client;
}

export function mediaUrl(path: string | null | undefined): string | undefined {
  if (!path || !backendOn) return undefined;
  return sb().storage.from("media").getPublicUrl(path).data.publicUrl;
}
