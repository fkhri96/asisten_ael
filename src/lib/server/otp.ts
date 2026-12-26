import "server-only";
import { randomInt } from "node:crypto";
import { createClient as createAdminClient, type AuthError } from "@supabase/supabase-js";
import { explainAuthError } from "@/lib/auth-errors";
import { SUPABASE_URL } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { AppError } from "./errors";
import { sendCode, type CodePurpose } from "./mail";

const MINUTE = 60_000;
const HOUR = 60 * MINUTE;
const DAY = 24 * HOUR;
/** Gmail biasa berhenti mengirim di sekitar 500 email per hari. */
const DAILY_LIMIT = 400;
const PER_EMAIL = 5;
const PER_NETWORK = 20;
const GUEST_CODE_AGE = 10 * MINUTE;
const GUEST_TRIES = 5;

/** Supabase hanya membuat akun dan kodenya. Email dikirim oleh mail.ts. */
function admin() {
  const key = process.env.SUPABASE_SECRET_KEY?.trim();
  if (!key) throw new AppError(503, "SUPABASE_SECRET_KEY belum diisi di .env.local.", "email_belum_siap");
  return createAdminClient(SUPABASE_URL, key, { auth: { persistSession: false, autoRefreshToken: false } }).auth.admin;
}

function fromSupabase(error: AuthError): AppError {
  if (error.status === 401 || error.status === 403) {
    return new AppError(502, "Supabase menolak SUPABASE_SECRET_KEY. Periksa nilainya di .env.local.", "kunci_ditolak");
  }
  return new AppError(error.status && error.status >= 400 ? error.status : 502, explainAuthError(error), error.code);
}

/**
 * Catatan kirim ada di memori server, jadi hilang saat server dijalankan ulang
 * dan tidak dibagi jika aplikasi berjalan di beberapa server sekaligus.
 */
const sent: { email: string; network: string; at: number }[] = [];

/** Mengembalikan fungsi pembatal, dipakai jika emailnya ternyata gagal terkirim. */
function reserve(email: string, network: string) {
  const now = Date.now();
  while (sent.length && sent[0].at < now - DAY) sent.shift();
  const lastHour = sent.filter((entry) => entry.at > now - HOUR);
  const toEmail = lastHour.filter((entry) => entry.email === email);
  const wait = Math.ceil(((toEmail.at(-1)?.at ?? 0) + MINUTE - now) / 1000);
  if (wait > 0) throw new AppError(429, `Kode baru saja dikirim. Tunggu ${wait} detik untuk meminta lagi.`, "tunggu");
  if (toEmail.length >= PER_EMAIL) throw new AppError(429, "Email ini sudah terlalu sering meminta kode. Coba lagi satu jam lagi.", "batas_email");
  if (lastHour.filter((entry) => entry.network === network).length >= PER_NETWORK) {
    throw new AppError(429, "Terlalu banyak permintaan kode dari jaringan ini. Coba lagi satu jam lagi.", "batas_jaringan");
  }
  if (sent.length >= DAILY_LIMIT) throw new AppError(429, "Batas kirim email hari ini tercapai. Pakai mode tamu dulu.", "batas_harian");

  const entry = { email, network, at: now };
  sent.push(entry);
  return () => {
    sent.splice(sent.indexOf(entry), 1);
  };
}

export type CodeRequest = { purpose: Exclude<CodePurpose, "tamu">; email: string; name: string; password: string };

async function createCode({ purpose, email, name, password }: CodeRequest): Promise<string | null> {
  const data = { full_name: name || email.split("@")[0] };
  const { data: result, error } = await admin().generateLink(
    purpose === "daftar"
      ? { type: "signup", email, password, options: { data } }
      : purpose === "masuk"
        ? { type: "magiclink", email, options: { data } }
        : { type: "recovery", email },
  );
  if (!error) return result.properties.email_otp;
  // Halaman lupa kata sandi tidak memberi tahu apakah sebuah email terdaftar.
  if (purpose === "sandi" && error.code === "user_not_found") return null;
  if (purpose === "daftar" && error.code === "email_exists") {
    throw new AppError(409, explainAuthError({ code: "user_already_exists" }), "user_already_exists");
  }
  throw fromSupabase(error);
}

export async function requestCode(request: CodeRequest, network: string) {
  const release = reserve(request.email, network);
  try {
    const code = await createCode(request);
    if (code) await sendCode(request.purpose, request.email, code);
  } catch (error) {
    release();
    throw error;
  }
}

/** Akun tamu belum punya email, jadi Supabase tidak bisa membuatkan kodenya. */
const guestCodes = new Map<string, { email: string; code: string; until: number; tries: number }>();

async function requireGuest(): Promise<string> {
  const { data } = await (await createClient()).auth.getUser();
  if (!data.user) throw new AppError(401, "Sesi berakhir. Masuk lagi untuk melanjutkan.", "auth");
  if (!data.user.is_anonymous) throw new AppError(409, "Akun ini sudah punya email. Muat ulang halamannya.", "bukan_tamu");
  return data.user.id;
}

export async function requestGuestCode(email: string, network: string) {
  const userId = await requireGuest();
  admin();
  const release = reserve(email, network);
  const code = String(randomInt(1_000_000)).padStart(6, "0");
  try {
    await sendCode("tamu", email, code);
  } catch (error) {
    release();
    throw error;
  }
  const now = Date.now();
  for (const [id, entry] of guestCodes) if (entry.until < now) guestCodes.delete(id);
  guestCodes.set(userId, { email, code, until: now + GUEST_CODE_AGE, tries: 0 });
}

/** Id penggunanya tetap, jadi seluruh riwayat tamu ikut pindah ke akun email. */
export async function confirmGuestCode(code: string) {
  const userId = await requireGuest();
  const entry = guestCodes.get(userId);
  if (!entry || entry.until < Date.now() || entry.tries >= GUEST_TRIES || entry.code !== code) {
    if (entry) entry.tries += 1;
    throw new AppError(403, explainAuthError({ code: "otp_expired" }), "otp_expired");
  }
  guestCodes.delete(userId);
  const { error } = await admin().updateUserById(userId, { email: entry.email, email_confirm: true });
  if (error) throw fromSupabase(error);
}
