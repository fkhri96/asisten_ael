import "server-only";
import { Readability } from "@mozilla/readability";
import { parseHTML } from "linkedom";
import mammoth from "mammoth";
import { extractText } from "unpdf";
import type { SourceKind } from "@/lib/types";
import { AppError } from "./errors";
import { fetchPage, parsePublicUrl } from "./fetch-page";
import { readScannedPdf, transcribeAudio, transcribeYouTube } from "./gemini";

export type Extracted = { kind: SourceKind; name: string; content: string; url?: string; mime?: string };

export const DOCX = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";

function tidy(text: string) {
  return text
    .replace(/\u0000/g, "")
    .replace(/\r\n?/g, "\n")
    .replace(/[ \t\u00a0]+/g, " ")
    .replace(/ ?\n ?/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function decodeText(bytes: Uint8Array, charset?: string) {
  if (bytes[0] === 0xff && bytes[1] === 0xfe) return new TextDecoder("utf-16le").decode(bytes);
  if (bytes[0] === 0xfe && bytes[1] === 0xff) return new TextDecoder("utf-16be").decode(bytes);
  if (charset) {
    try {
      return new TextDecoder(charset).decode(bytes);
    } catch {
      // Nama charset tidak dikenal: lanjut menebak di bawah.
    }
  }
  try {
    return new TextDecoder("utf-8", { fatal: true }).decode(bytes);
  } catch {
    return new TextDecoder("windows-1252").decode(bytes);
  }
}

async function readPdf(bytes: Uint8Array): Promise<string> {
  let pages: string[];
  try {
    // pdf.js mengambil alih buffer yang diterimanya, jadi beri salinan.
    pages = (await extractText(bytes.slice(), { mergePages: false })).text;
  } catch (error) {
    if ((error as Error).name === "PasswordException") {
      throw new AppError(422, "PDF ini dikunci kata sandi. Buka kuncinya lalu unggah lagi.");
    }
    throw new AppError(422, "PDF ini rusak atau tidak bisa dibaca.");
  }
  const letters = pages.join("").replace(/\s/g, "").length;
  if (letters / Math.max(pages.length, 1) < 40) {
    const scanned = await readScannedPdf(bytes);
    if (scanned.length > letters) return scanned;
  }
  return pages.map((page, i) => `[Halaman ${i + 1}]\n${tidy(page)}`).join("\n\n");
}

export async function extractFile(bytes: Uint8Array, name: string, mime: string): Promise<Extracted> {
  const extension = name.toLowerCase().split(".").pop();
  let content: string;
  if (mime === "application/pdf" || extension === "pdf") {
    content = await readPdf(bytes);
  } else if (mime === DOCX || extension === "docx") {
    try {
      content = (await mammoth.extractRawText({ buffer: Buffer.from(bytes) })).value;
    } catch {
      throw new AppError(422, "File Word ini rusak atau bukan format DOCX.");
    }
  } else if (mime === "text/plain" || extension === "txt") {
    content = decodeText(bytes);
  } else {
    throw new AppError(415, "Format file belum didukung. Gunakan PDF, DOCX, atau TXT.");
  }
  content = tidy(content);
  if (content.replace(/\[Halaman \d+\]|\s/g, "").length < 10) {
    throw new AppError(422, "Tidak ada teks yang bisa dibaca dari file ini.");
  }
  return { kind: "file", name, content, mime };
}

export async function extractAudio(bytes: Uint8Array, name: string, mime: string): Promise<Extracted> {
  const content = tidy(await transcribeAudio(bytes, mime));
  if (!content) throw new AppError(422, "Tidak ada ucapan yang terdengar di rekaman ini.");
  return { kind: "audio", name, content, mime };
}

export function youTubeId(url: URL): string | null {
  const host = url.hostname.replace(/^(www|m|music)\./, "");
  let id: string | null | undefined;
  if (host === "youtu.be") id = url.pathname.split("/")[1];
  else if (host === "youtube.com") {
    id = url.pathname === "/watch" ? url.searchParams.get("v") : /^\/(?:shorts|live|embed)\/([^/]+)/.exec(url.pathname)?.[1];
  }
  return id && /^[\w-]{11}$/.test(id) ? id : null;
}

async function youTubeTitle(url: string): Promise<string | null> {
  try {
    const response = await fetch(`https://www.youtube.com/oembed?format=json&url=${encodeURIComponent(url)}`, {
      signal: AbortSignal.timeout(5000),
    });
    if (response.status === 401 || response.status === 403 || response.status === 404) {
      throw new AppError(422, "Video ini privat, dihapus, atau tidak ditemukan.");
    }
    const data = (await response.json()) as { title?: string };
    return data.title ?? null;
  } catch (error) {
    if (error instanceof AppError) throw error;
    return null;
  }
}

function htmlToText(html: string) {
  const spaced = html
    .replace(/\s+/g, " ")
    .replace(/<h[1-6][^>]*>/gi, "\n\n## ")
    .replace(/<li[^>]*>/gi, "\n- ")
    .replace(/<br\s*\/?>/gi, "\n")
    .replace(/<\/t[dh]>/gi, " | ")
    .replace(/<\/tr>/gi, "\n")
    .replace(/<\/(?:p|div|h[1-6]|ul|ol|table|blockquote|pre|figure|section)>/gi, "\n\n");
  return tidy(parseHTML(`<!doctype html><html><body>${spaced}</body></html>`).document.body.textContent ?? "");
}

export async function extractLink(rawUrl: string): Promise<Extracted> {
  const url = parsePublicUrl(rawUrl);

  const videoId = youTubeId(url);
  if (videoId) {
    const canonical = `https://www.youtube.com/watch?v=${videoId}`;
    const title = await youTubeTitle(canonical);
    const content = tidy(await transcribeYouTube(canonical));
    if (!content) throw new AppError(422, "Isi video ini tidak bisa dibaca.");
    return { kind: "youtube", name: title ?? `Video YouTube ${videoId}`, content, url: canonical };
  }

  const page = await fetchPage(url.href);
  if (page.type === "application/pdf") {
    const name = decodeURIComponent(new URL(page.url).pathname.split("/").pop() || "Dokumen.pdf");
    return { ...(await extractFile(page.bytes, name, page.type)), kind: "link", url: page.url };
  }
  if (page.type && !/^text\/|xhtml/.test(page.type)) {
    throw new AppError(415, "Tautan ini bukan halaman artikel atau PDF.");
  }

  const raw = decodeText(page.bytes, page.charset);
  if (page.type === "text/plain") {
    return { kind: "link", name: new URL(page.url).hostname, content: tidy(raw), url: page.url };
  }

  const { document } = parseHTML(raw);
  const pageTitle = document.title?.trim();
  const article = new Readability(document as unknown as Document).parse();
  const content = article?.content ? htmlToText(article.content) : "";
  if (content.length < 200) {
    throw new AppError(
      422,
      "Halaman ini tidak memuat artikel yang bisa dibaca. Salin isinya lalu tempel di sini.",
    );
  }
  return { kind: "link", name: article?.title || pageTitle || new URL(page.url).hostname, content, url: page.url };
}
