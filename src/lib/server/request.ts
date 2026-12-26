import "server-only";
import { createClient, type ServerClient } from "@/lib/supabase/server";
import type { Quota } from "@/lib/types";
import { AppError } from "./errors";

export async function requireUser(): Promise<{ supabase: ServerClient; userId: string }> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims.sub;
  if (!userId) throw new AppError(401, "Sesi berakhir. Masuk lagi untuk melanjutkan.", "auth");
  return { supabase, userId };
}

export async function readBody(request: Request): Promise<Record<string, unknown>> {
  const body: unknown = await request.json().catch(() => null);
  if (!body || typeof body !== "object" || Array.isArray(body)) {
    throw new AppError(400, "Permintaan tidak valid.");
  }
  return body as Record<string, unknown>;
}

const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

export function uuid(value: unknown, field: string): string {
  if (typeof value !== "string" || !UUID.test(value)) throw new AppError(400, `Nilai ${field} tidak valid.`);
  return value;
}

export async function getQuota(supabase: ServerClient): Promise<Quota> {
  const { data, error } = await supabase.rpc("summary_quota");
  if (error) throw error;
  if (!data) throw new AppError(403, "Profil belum terbentuk. Pastikan migrasi database sudah dijalankan.");
  return data as Quota;
}

export function assertQuotaLeft(quota: Quota) {
  if (quota.limit !== null && quota.used >= quota.limit) {
    throw new AppError(
      429,
      `Jatah ${quota.limit} ringkasan hari ini sudah terpakai. Jatah terisi lagi pukul 00.00 WIB. Mode Tanya Bebas tetap bisa dipakai.`,
      "quota",
    );
  }
}
