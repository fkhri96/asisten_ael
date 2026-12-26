const MESSAGES: Record<string, string> = {
  invalid_credentials: "Email atau kata sandi salah.",
  email_not_confirmed: "Email ini belum dikonfirmasi. Buka tautan yang dikirim ke emailmu.",
  user_already_exists: "Email ini sudah terdaftar. Masuk, atau pakai Lupa kata sandi.",
  email_exists: "Email ini sudah dipakai akun lain.",
  email_address_invalid: "Alamat email ini tidak diterima. Periksa lagi penulisannya.",
  email_address_not_authorized:
    "Supabase belum boleh mengirim email ke alamat ini. Pasang SMTP sendiri di Supabase (lihat README, bagian Email).",
  weak_password: "Kata sandi ini terlalu mudah ditebak. Pakai yang lebih panjang.",
  same_password: "Kata sandi baru harus berbeda dari yang lama.",
  signup_disabled: "Pendaftaran akun sedang ditutup di Supabase.",
  email_provider_disabled: "Login dengan email belum diaktifkan di Supabase (Authentication > Sign In / Providers).",
  anonymous_provider_disabled: "Mode tamu belum diaktifkan di Supabase (Authentication > Sign In / Providers).",
  over_email_send_rate_limit: "Batas kirim email Supabase tercapai. Coba lagi sekitar satu jam lagi.",
  over_request_rate_limit: "Terlalu banyak percobaan dari jaringan ini. Coba lagi nanti.",
  reauthentication_needed: "Login ini sudah terlalu lama. Minta tautan baru lewat Lupa kata sandi.",
  user_banned: "Akun ini dinonaktifkan.",
};

export function explainAuthError(cause: unknown): string {
  const { code = "", message = "" } = cause as { code?: string; message?: string };
  const wait = /after (\d+) seconds?/i.exec(message);
  if (wait) return `Tunggu ${wait[1]} detik, lalu coba lagi.`;
  if (MESSAGES[code]) return MESSAGES[code];
  if (/sending .*email/i.test(message)) return "Supabase gagal mengirim emailnya. Periksa pengaturan SMTP di Supabase.";
  if (/fetch/i.test(message)) return "Supabase tidak bisa dihubungi. Periksa koneksi internet dan alamat proyeknya.";
  return `Tidak bisa diproses: ${message || "penyebabnya tidak diketahui"}`;
}
