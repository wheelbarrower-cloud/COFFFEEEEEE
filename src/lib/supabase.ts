import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { mediaSrc } from "./demo/db";

const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;

/** True when Supabase keys are set. Without them the app runs the in-browser demo (see api.ts). */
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

/** Address of an uploaded photo or video (in demo mode, one kept in this browser). */
export function mediaUrl(path: string | null | undefined): string | undefined {
  if (!path) return undefined;
  if (!backendOn) return mediaSrc(path);
  return sb().storage.from("media").getPublicUrl(path).data.publicUrl;
}
