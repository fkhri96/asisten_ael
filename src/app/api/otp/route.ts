import { PASSWORD_MIN } from "@/lib/auth-errors";
import { AppError, errorResponse } from "@/lib/server/errors";
import { confirmGuestCode, requestCode, requestGuestCode } from "@/lib/server/otp";
import { readBody } from "@/lib/server/request";

export const maxDuration = 60;

function readEmail(value: unknown): string {
  const email = typeof value === "string" ? value.trim().toLowerCase() : "";
  // Koma dan tanda kurung ditolak supaya satu permintaan tidak bisa memuat beberapa penerima.
  if (email.length > 254 || !/^[^\s@,;:<>()"]+@[^\s@,;:<>()"]+\.[^\s@,;:<>()"]+$/.test(email)) {
    throw new AppError(400, "Alamat email belum benar. Contoh: nama@email.com.", "email_address_invalid");
  }
  return email;
}

export async function POST(request: Request) {
  try {
    // Tipe JSON mewajibkan izin CORS, jadi situs lain tidak bisa memicu pengiriman email.
    if (!request.headers.get("content-type")?.startsWith("application/json")) throw new AppError(415, "Permintaan tidak valid.");
    const body = await readBody(request);
    const network = request.headers.get("x-forwarded-for")?.split(",")[0].trim() || "lokal";

    switch (body.aksi) {
      case "masuk":
      case "sandi":
        await requestCode({ purpose: body.aksi, email: readEmail(body.email), name: "", password: "" }, network);
        break;
      case "daftar": {
        const name = typeof body.nama === "string" ? body.nama.trim().slice(0, 80) : "";
        const password = typeof body.sandi === "string" ? body.sandi : "";
        if (password.length < PASSWORD_MIN || password.length > 72) {
          throw new AppError(400, `Kata sandi harus ${PASSWORD_MIN} sampai 72 karakter.`, "weak_password");
        }
        await requestCode({ purpose: "daftar", email: readEmail(body.email), name, password }, network);
        break;
      }
      case "tamu":
        await requestGuestCode(readEmail(body.email), network);
        break;
      case "tamu-simpan":
        await confirmGuestCode(typeof body.kode === "string" ? body.kode : "");
        break;
      default:
        throw new AppError(400, "Permintaan tidak valid.");
    }
    return Response.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
