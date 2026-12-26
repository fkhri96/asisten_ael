import { createBrowserClient, type CookieOptions } from "@supabase/ssr";
import type { Database } from "@/lib/types";
import { SUPABASE_KEY, SUPABASE_URL } from "./env";
import { SHORT_SESSION, untilBrowserCloses } from "./remember";

/** Aplikasi lain di localhost bisa menulis cookie yang bukan hasil encodeURIComponent. */
function decode(value: string) {
  try {
    return decodeURIComponent(value);
  } catch {
    return value;
  }
}

function readCookies() {
  if (typeof document === "undefined" || !document.cookie) return [];
  return document.cookie.split("; ").map((pair) => {
    const at = pair.indexOf("=");
    return { name: pair.slice(0, at), value: decode(pair.slice(at + 1)) };
  });
}

function writeCookie(name: string, value: string, { path = "/", sameSite, maxAge }: CookieOptions) {
  const parts = [`${name}=${encodeURIComponent(value)}`, `path=${path}`];
  if (typeof sameSite === "string") parts.push(`samesite=${sameSite}`);
  if (maxAge !== undefined) parts.push(`max-age=${maxAge}`);
  if (location.protocol === "https:") parts.push("secure");
  document.cookie = parts.join("; ");
}

export function createClient() {
  return createBrowserClient<Database>(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: readCookies,
      setAll: (list) => {
        const short = readCookies().some((cookie) => cookie.name === SHORT_SESSION);
        for (const { name, value, options } of list) {
          writeCookie(name, value, short ? untilBrowserCloses(options) : options);
        }
      },
    },
  });
}

/** Dipanggil sebelum masuk, supaya cookie sesi langsung ditulis dengan masa berlaku yang benar. */
export function rememberSession(remember: boolean) {
  writeCookie(SHORT_SESSION, "1", { sameSite: "lax", maxAge: remember ? 0 : undefined });
}

/**
 * Supabase menampilkan JSON mentah jika browser diarahkan ke Google yang belum
 * diaktifkan, jadi statusnya diperiksa sebelum pengguna meninggalkan halaman.
 */
export async function googleEnabled(): Promise<boolean> {
  const response = await fetch(`${SUPABASE_URL}/auth/v1/settings`, { headers: { apikey: SUPABASE_KEY } });
  if (!response.ok) return true;
  const settings = (await response.json()) as { external?: { google?: boolean } };
  return settings.external?.google !== false;
}
