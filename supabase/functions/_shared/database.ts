// Shared by the functions the database calls in the background ("push" and "moderate").

export const env = (name: string) => Deno.env.get(name) ?? "";

const SECRET = env("FUNCTION_SECRET");
export const SUPABASE_URL = env("SUPABASE_URL");

/** The project's secret key: new-style keys arrive in SUPABASE_SECRET_KEYS, the legacy one in SUPABASE_SERVICE_ROLE_KEY. */
function serviceKey() {
  try {
    const keys = Object.values(JSON.parse(env("SUPABASE_SECRET_KEYS") || "{}") as Record<string, string>);
    if (keys[0]) return keys[0];
  } catch {
    // fall back to the legacy key
  }
  return env("SUPABASE_SERVICE_ROLE_KEY");
}
const SERVICE_KEY = serviceKey();

/** True when the request carries the database's shared secret (compared in constant time). */
export function fromDatabase(req: Request) {
  const given = req.headers.get("x-function-secret") ?? "";
  if (!SECRET || given.length !== SECRET.length) return false;
  let diff = 0;
  for (let i = 0; i < SECRET.length; i++) diff |= SECRET.charCodeAt(i) ^ given.charCodeAt(i);
  return diff === 0;
}

/** Calls a database function with the project's secret key. */
export async function rpc<T>(name: string, args: Record<string, unknown>): Promise<T> {
  const res = await fetch(`${SUPABASE_URL}/rest/v1/rpc/${name}`, {
    method: "POST",
    headers: {
      apikey: SERVICE_KEY,
      // legacy keys are JWTs and go in Authorization too; new secret keys only in apikey
      ...(SERVICE_KEY.startsWith("eyJ") ? { Authorization: `Bearer ${SERVICE_KEY}` } : {}),
      "Content-Type": "application/json",
    },
    body: JSON.stringify(args),
  });
  const text = await res.text();
  if (!res.ok) throw new Error(`${name}: ${res.status} ${text}`);
  return (text ? JSON.parse(text) : null) as T;
}
