import { OtpError } from "./auth-errors";

type OtpAction =
  | { aksi: "masuk" | "sandi" | "tamu"; email: string }
  | { aksi: "daftar"; email: string; nama: string; sandi: string }
  | { aksi: "tamu-simpan"; kode: string };

/** Meminta server mengirim kode lewat email, atau menyimpan email tamu setelah kodenya cocok. */
export async function postOtp(action: OtpAction): Promise<void> {
  const response = await fetch("/api/otp", {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(action),
  }).catch(() => null);
  if (!response) throw new OtpError("Server Ael tidak bisa dihubungi. Periksa koneksimu, lalu coba lagi.");
  if (response.ok) return;
  const { error, code } = (await response.json().catch(() => ({}))) as { error?: string; code?: string };
  throw new OtpError(error ?? "Kode tidak bisa dikirim. Coba lagi.", code);
}
