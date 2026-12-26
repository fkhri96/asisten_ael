import "server-only";
import { createTransport } from "nodemailer";
import { AppError } from "./errors";

const HOST = process.env.SMTP_HOST || "smtp.gmail.com";
const PORT = Number(process.env.SMTP_PORT) || 465;

/** Judul disesuaikan dengan keperluannya, supaya penerima tahu untuk apa kode itu diminta. */
const TITLES = {
  masuk: "Kode masuk Ael",
  daftar: "Kode konfirmasi akun Ael",
  sandi: "Kode ganti kata sandi Ael",
  tamu: "Kode simpan riwayat Ael",
};

export type CodePurpose = keyof typeof TITLES;

export async function sendCode(purpose: CodePurpose, to: string, code: string) {
  const user = process.env.SMTP_USER?.trim();
  // Google menampilkan sandi aplikasi dengan spasi di antara tiap empat huruf.
  const pass = process.env.SMTP_PASSWORD?.replace(/\s/g, "");
  if (!user || !pass) {
    throw new AppError(503, "Pengirim email belum diisi. Lengkapi SMTP_USER dan SMTP_PASSWORD di .env.local.", "email_belum_siap");
  }

  const title = TITLES[purpose];
  const warning = "Kode hanya bisa dipakai sekali. Jangan berikan kepada siapa pun. Abaikan email ini jika kamu tidak memintanya.";
  try {
    await createTransport({
      host: HOST,
      port: PORT,
      secure: PORT === 465,
      auth: { user, pass },
      connectionTimeout: 10_000,
      greetingTimeout: 10_000,
      socketTimeout: 20_000,
    }).sendMail({
      from: { name: "Ael", address: user },
      to: { name: "", address: to },
      subject: `${title}: ${code}`,
      text: `${title}\n\nMasukkan kode ini di halaman Ael: ${code}\n\n${warning}`,
      html: `<h2>${title}</h2><p>Masukkan kode ini di halaman Ael:</p><p style="font-size:28px;font-weight:bold;letter-spacing:4px">${code}</p><p>${warning}</p>`,
    });
  } catch (cause) {
    const { code: reason, responseCode } = cause as { code?: string; responseCode?: number };
    console.error("Email kode gagal dikirim:", reason, responseCode);
    if (reason === "EAUTH") {
      throw new AppError(502, "Gmail menolak sandi aplikasinya. Periksa SMTP_USER dan SMTP_PASSWORD di .env.local.", "email_ditolak");
    }
    throw new AppError(502, "Email tidak bisa dikirim sekarang. Periksa koneksi internet, lalu coba lagi.", "email_gagal");
  }
}
