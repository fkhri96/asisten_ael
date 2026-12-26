import type { Source, SourceKind } from "./types";

const number = new Intl.NumberFormat("id-ID");
const time = new Intl.DateTimeFormat("id-ID", { hour: "2-digit", minute: "2-digit" });
const day = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short" });
const dayYear = new Intl.DateTimeFormat("id-ID", { day: "numeric", month: "short", year: "numeric" });

export function formatDate(iso: string) {
  const date = new Date(iso);
  const now = new Date();
  if (date.toDateString() === now.toDateString()) return `Hari ini ${time.format(date)}`;
  return (date.getFullYear() === now.getFullYear() ? day : dayYear).format(date);
}

export function formatDuration(seconds: number) {
  const m = Math.floor(seconds / 60);
  return `${String(m).padStart(2, "0")}:${String(Math.floor(seconds % 60)).padStart(2, "0")}`;
}

export const KIND_LABEL: Record<SourceKind, string> = {
  text: "Teks",
  file: "File",
  link: "Artikel",
  youtube: "YouTube",
  audio: "Rekaman",
};

export function sourceMeta(source: Pick<Source, "kind" | "char_count" | "truncated">) {
  return `${KIND_LABEL[source.kind]}, ${number.format(source.char_count)} karakter${source.truncated ? " (dipotong)" : ""}`;
}

export function errorText(error: unknown, fallback: string) {
  if (!navigator.onLine) return "Kamu sedang offline. Periksa koneksi internet lalu coba lagi.";
  if ((error as { code?: string } | null)?.code === "PGRST205") {
    return "Tabel database belum dibuat. Jalankan file SQL di folder supabase/migrations lewat SQL Editor Supabase.";
  }
  return error instanceof Error && error.message ? error.message : fallback;
}
