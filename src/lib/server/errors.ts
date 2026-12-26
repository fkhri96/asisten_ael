import "server-only";
import { ApiError } from "@google/genai";

/** Kesalahan yang pesannya aman dan berguna untuk ditampilkan ke pengguna. */
export class AppError extends Error {
  constructor(
    public status: number,
    message: string,
    public code?: string,
  ) {
    super(message);
  }
}

export function toAppError(error: unknown): AppError {
  if (error instanceof AppError) return error;
  if (error instanceof ApiError) {
    const detail = error.message;
    if (/api key/i.test(detail) || error.status === 401 || error.status === 403) {
      return new AppError(502, "Kunci Gemini ditolak. Periksa GEMINI_API_KEY di server.", "gemini_key");
    }
    if (error.status === 404) {
      return new AppError(502, "Model Gemini tidak ditemukan. Periksa GEMINI_MODEL di server.", "gemini_model");
    }
    if (error.status === 429) {
      return new AppError(503, "Batas pemakaian Gemini sedang tercapai. Coba lagi sebentar lagi.", "gemini_busy");
    }
    if (error.status >= 500) {
      return new AppError(503, "Gemini sedang sibuk. Coba lagi sebentar lagi.", "gemini_busy");
    }
  }
  console.error(error);
  if (error instanceof Error && /fetch failed|terminated|socket|ECONNRESET/i.test(error.message)) {
    return new AppError(502, "Sambungan ke Gemini terputus. Coba lagi.", "gemini_busy");
  }
  return new AppError(500, "Terjadi kesalahan di server. Coba lagi.");
}

export function errorResponse(error: unknown) {
  const { status, message, code } = toAppError(error);
  return Response.json({ error: message, code }, { status });
}
