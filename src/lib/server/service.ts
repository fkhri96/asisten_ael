import "server-only";
import { createClient, type AuthError } from "@supabase/supabase-js";
import { explainAuthError } from "@/lib/auth-errors";
import { SUPABASE_URL } from "@/lib/supabase/env";
import type { Database } from "@/lib/types";
import { AppError } from "./errors";

/** Melewati RLS. Periksa dulu siapa yang meminta sebelum memakainya. */
export function serviceClient() {
  const key = process.env.SUPABASE_SECRET_KEY?.trim();
  if (!key) throw new AppError(503, "SUPABASE_SECRET_KEY belum diisi di .env.local.", "email_belum_siap");
  return createClient<Database>(SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false } });
}

export function fromSupabase(error: AuthError): AppError {
  if (error.status === 401 || error.status === 403) {
    return new AppError(502, "Supabase menolak SUPABASE_SECRET_KEY. Periksa nilainya di .env.local.", "kunci_ditolak");
  }
  return new AppError(error.status && error.status >= 400 ? error.status : 502, explainAuthError(error), error.code);
}
