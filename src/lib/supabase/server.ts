import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import type { Database } from "@/lib/types";
import { SUPABASE_KEY, SUPABASE_URL } from "./env";
import { SHORT_SESSION, untilBrowserCloses } from "./remember";

export async function createClient() {
  const store = await cookies();
  return createServerClient<Database>(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => store.getAll(),
      setAll: (list) => {
        const short = store.has(SHORT_SESSION);
        try {
          for (const { name, value, options } of list) {
            store.set(name, value, short ? untilBrowserCloses(options) : options);
          }
        } catch {
          // Cookie tidak bisa ditulis setelah respons mulai mengalir. Token
          // berikutnya tetap diperbarui oleh proxy.ts.
        }
      },
    },
  });
}

export type ServerClient = Awaited<ReturnType<typeof createClient>>;
