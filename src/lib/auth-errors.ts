export const PASSWORD_MIN = 8;

const MESSAGES: Record<string, string> = {
  invalid_credentials: "Email atau kata sandi salah.",
  email_not_confirmed: "Email ini belum dikonfirmasi. Masuk lewat Kode email untuk mengonfirmasinya.",
  user_already_exists: "Email ini sudah terdaftar. Masuk, atau pakai Lupa kata sandi.",
  email_exists: "Email ini sudah dipakai akun lain.",
  email_address_invalid: "Alamat email ini tidak diterima. Periksa lagi penulisannya.",
  otp_expired: "Kode salah atau sudah kedaluwarsa. Periksa lagi, atau minta kode baru.",
  weak_password: "Kata sandi ini terlalu mudah ditebak. Pakai yang lebih panjang.",
  same_password: "Kata sandi baru harus berbeda dari yang lama.",
  signup_disabled: "Pendaftaran akun sedang ditutup di Supabase.",
  email_provider_disabled: "Login dengan email belum diaktifkan di Supabase (Authentication > Sign In / Providers).",
  anonymous_provider_disabled: "Mode tamu belum diaktifkan di Supabase (Authentication > Sign In / Providers).",
  over_request_rate_limit: "Terlalu banyak percobaan dari jaringan ini. Coba lagi nanti.",
  reauthentication_needed: "Login ini sudah terlalu lama. Minta kode baru lewat Lupa kata sandi.",
  user_banned: "Akun ini dinonaktifkan.",
};

/** Galat dari server Ael. Pesannya sudah siap ditampilkan apa adanya. */
export class OtpError extends Error {
  constructor(
    message: string,
    public code?: string,
  ) {
    super(message);
  }
}

export function explainAuthError(cause: unknown): string {
  if (cause instanceof OtpError) return cause.message;
  const { code = "", message = "" } = cause as { code?: string; message?: string };
  if (MESSAGES[code]) return MESSAGES[code];
  if (/fetch/i.test(message)) return "Supabase tidak bisa dihubungi. Periksa koneksi internet dan alamat proyeknya.";
  return `Tidak bisa diproses: ${message || "penyebabnya tidak diketahui"}`;
}
