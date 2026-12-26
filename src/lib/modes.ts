import type { Mode } from "./types";

export const DEFAULT_TITLE = "Ringkasan baru";

export const MODES: { value: Mode; label: string; hint: string }[] = [
  { value: "bullets", label: "Poin Penting", hint: "Daftar gagasan utama" },
  { value: "tldr", label: "TL;DR Singkat", hint: "Satu paragraf inti sari" },
  { value: "actions", label: "Action Items", hint: "Tugas yang harus dikerjakan" },
  { value: "eli5", label: "Penjelasan Sederhana", hint: "Bahasa ringan untuk pemula" },
  { value: "chat", label: "Tanya Bebas", hint: "Tidak memakai jatah ringkasan" },
];

export function modeLabel(mode: Mode) {
  return MODES.find((m) => m.value === mode)?.label ?? mode;
}

export function isMode(value: unknown): value is Mode {
  return MODES.some((m) => m.value === value);
}

/** Batas rekaman paket free. Paket Pro hanya dibatasi ukuran file. */
export const FREE_RECORDING_SECONDS = 10 * 60;
/** Teks sepanjang ini di mode ringkasan dianggap materi baru, bukan instruksi. */
export const PASTED_TEXT_MIN = 280;
