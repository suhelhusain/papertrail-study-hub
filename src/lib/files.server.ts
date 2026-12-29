import { createClient } from "@supabase/supabase-js";

import type { Database } from "@/integrations/supabase/types";

// Read-only client for data any visitor may see. Built per call: env is only readable inside a handler.
export function publicClient() {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  return createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      // Opaque sb_ keys aren't JWTs; send only apikey, not the default Authorization bearer.
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`)
          h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
}

async function digest(text: string): Promise<Uint8Array> {
  return new Uint8Array(await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text)));
}

/** Compares digests in full, so the time taken says nothing about how close a guess was. An unset passcode never matches. */
export async function passcodeMatches(
  input: string,
  expected: string | undefined,
): Promise<boolean> {
  if (!expected || !input) return false;
  const [a, b] = await Promise.all([digest(input), digest(expected)]);
  let diff = 0;
  for (let i = 0; i < a.length; i++) diff |= (a[i] ?? 0) ^ (b[i] ?? 0);
  return diff === 0;
}

/** Uploads are admin-only: every upload call must carry the admin passcode. */
export async function requirePasscode(input: string): Promise<void> {
  if (!(await passcodeMatches(input, process.env["UPLOAD_PASSCODE"])))
    throw new Error("Wrong passcode.");
}
