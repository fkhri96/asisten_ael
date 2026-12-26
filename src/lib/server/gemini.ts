import "server-only";
import { FileState, GoogleGenAI, type Part } from "@google/genai";
import { AppError } from "./errors";

export const GEMINI_MODEL = process.env.GEMINI_MODEL || "gemini-3.5-flash-lite";

// Batas total request inline Gemini 20 MB, dan base64 menambah sekitar sepertiga.
const INLINE_MAX_BYTES = 14 * 1024 * 1024;

let client: GoogleGenAI | undefined;

export function gemini(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) throw new AppError(503, "GEMINI_API_KEY belum diisi di .env.local.", "gemini_key");
  client ??= new GoogleGenAI({ apiKey });
  return client;
}

/** Menjalankan `task` dengan file sebagai masukan Gemini, lalu membersihkan unggahannya. */
async function withFilePart<T>(bytes: Uint8Array, mimeType: string, task: (part: Part) => Promise<T>): Promise<T> {
  if (bytes.byteLength <= INLINE_MAX_BYTES) {
    return task({ inlineData: { data: Buffer.from(bytes).toString("base64"), mimeType } });
  }
  const ai = gemini();
  let file = await ai.files.upload({
    file: new Blob([bytes as Uint8Array<ArrayBuffer>], { type: mimeType }),
    config: { mimeType },
  });
  const name = file.name!;
  try {
    const deadline = Date.now() + 120_000;
    while (file.state === FileState.PROCESSING && Date.now() < deadline) {
      await new Promise((resolve) => setTimeout(resolve, 1500));
      file = await ai.files.get({ name });
    }
    if (file.state !== FileState.ACTIVE || !file.uri) {
      throw new AppError(502, "Gemini gagal memproses file ini. Coba file yang lebih kecil.");
    }
    return await task({ fileData: { fileUri: file.uri, mimeType } });
  } finally {
    await ai.files.delete({ name }).catch(() => undefined);
  }
}

async function readPart(part: Part, instruction: string, signal?: AbortSignal): Promise<string> {
  const response = await gemini().models.generateContent({
    model: GEMINI_MODEL,
    contents: [{ role: "user", parts: [part, { text: instruction }] }],
    config: { abortSignal: signal },
  });
  return response.text?.trim() ?? "";
}

const NOTHING = "TIDAK_ADA";

function orNothing(text: string) {
  return text.replace(/[.\s]+$/, "") === NOTHING ? "" : text;
}

export async function transcribeAudio(bytes: Uint8Array, mimeType: string, signal?: AbortSignal) {
  return withFilePart(bytes, mimeType, async (part) =>
    orNothing(
      await readPart(
        part,
        `Tulis transkrip rekaman ini dalam bahasa aslinya. Pisahkan paragraf saat topik atau pembicara berganti. Beri label "Pembicara 1:", "Pembicara 2:" hanya jika ada lebih dari satu suara. Jangan menambah ringkasan atau komentar. Jika tidak ada ucapan yang terdengar, jawab hanya ${NOTHING}.`,
        signal,
      ),
    ),
  );
}

export async function readScannedPdf(bytes: Uint8Array, signal?: AbortSignal) {
  return withFilePart(bytes, "application/pdf", async (part) =>
    orNothing(
      await readPart(
        part,
        `Dokumen ini hasil pindaian. Salin seluruh teks yang terbaca sesuai urutannya. Pertahankan judul, daftar, dan tabel dalam format Markdown. Jangan meringkas atau menambah komentar. Jika tidak ada teks, jawab hanya ${NOTHING}.`,
        signal,
      ),
    ),
  );
}

export async function transcribeYouTube(url: string, signal?: AbortSignal) {
  return orNothing(
    await readPart(
      { fileData: { fileUri: url } },
      `Tulis isi video ini sebagai transkrip bertanda waktu [mm:ss] dalam bahasa aslinya. Untuk video lebih dari 30 menit, padatkan tiap bagian menjadi catatan rinci tanpa menghilangkan angka, nama, dan istilah. Sertakan teks penting yang hanya tampil di layar. Jangan menambah komentar. Jika video tidak bisa dipahami, jawab hanya ${NOTHING}.`,
      signal,
    ),
  );
}
