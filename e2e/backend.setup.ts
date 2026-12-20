// Runs before the backend tests: they create fixed test accounts, so they need a fresh database.
import { test as setup } from "@playwright/test";
import { value } from "./helpers";

setup("the local database is reachable and fresh", async () => {
  let used: number;
  try {
    used = await value<number>("select count(*)::int from auth.users where email like '%@test.local'");
  } catch (e) {
    throw new Error(`Can't reach the local Supabase database. Start it with \`npx supabase start\`.\n${(e as Error).message}`);
  }
  if (used > 0) {
    throw new Error("The local database has test accounts from an earlier run. Reset it with `npx supabase db reset`, then run the tests again.");
  }
});
