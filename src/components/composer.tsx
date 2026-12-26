"use client";

import { useEffect, useId, useRef, useState } from "react";
import { errorText, formatDuration, KIND_LABEL } from "@/lib/format";
import { FREE_RECORDING_SECONDS, MODES, modeLabel } from "@/lib/modes";
import { createClient } from "@/lib/supabase/client";
import type { Mode, Source } from "@/lib/types";
import { postJson } from "./chat";
import { Icon, ModeGlyph, SOURCE_ICON, type IconName } from "./icons";
import { useLibrary } from "./library";
import { SourcePicker } from "./source-picker";
import { Button, IconButton, Menu, TextDialog } from "./ui";
import { ACCEPT, uploadFile, type Attachments } from "./use-attachments";
import { useRecorder } from "./use-recorder";

const MAX_ROWS_PX = 6 * 24;
const BARE_URL = /^https?:\/\/\S+$/i;

export function Composer({
  store,
  defaultMode,
  streaming,
  onSubmit,
  onStop,
  showChips,
}: {
  store: Attachments;
  defaultMode: Mode;
  streaming: boolean;
  onSubmit: (input: { text: string; mode: Mode; sources: Source[] }) => Promise<boolean>;
  onStop: () => void;
  showChips?: boolean;
}) {
  const { user, profile, quota, notify } = useLibrary();
  const [text, setText] = useState("");
  const [picked, setPicked] = useState<Mode | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [dialog, setDialog] = useState<"link" | "library" | null>(null);
  const [dictating, setDictating] = useState(false);
  const field = useRef<HTMLTextAreaElement>(null);
  const files = useRef<HTMLInputElement>(null);
  const fieldId = useId();
  const recorder = useRecorder(profile?.plan === "pro" ? null : FREE_RECORDING_SECONDS);

  const mode = picked ?? defaultMode;
  const { attachments } = store;
  const waiting = attachments.some((a) => a.status === "uploading" || a.status === "reading");
  const ready = attachments.flatMap((a) => a.source ?? []);
  const canSend = !waiting && !dictating && (Boolean(text.trim()) || ready.length > 0);

  useEffect(() => {
    const element = field.current;
    if (!element) return;
    element.style.height = "auto";
    element.style.height = `${Math.min(element.scrollHeight, MAX_ROWS_PX)}px`;
  }, [text]);

  function pickFiles(accept: string) {
    if (!files.current) return;
    files.current.accept = accept;
    files.current.click();
  }

  function quotaSpent() {
    if (mode === "chat" || !quota || quota.limit === null || quota.used < quota.limit) return false;
    setNotice(
      `Jatah ${quota.limit} ringkasan hari ini sudah terpakai dan terisi lagi pukul 00.00 WIB. Mode Tanya Bebas tetap bisa dipakai.`,
    );
    return true;
  }

  async function submit(extra: Source[] = []) {
    const value = text.trim();
    const sources = [...ready, ...extra];
    setNotice(null);
    if (streaming || (!extra.length && !canSend)) return;
    if (quotaSpent()) return;

    if (BARE_URL.test(value)) {
      setText("");
      const source = await store.addLink(value);
      if (!source) return;
      if (mode === "chat") {
        setNotice("Tautan sudah dibaca. Tulis pertanyaanmu tentang isinya.");
        return;
      }
      await deliver("", [...sources, source]);
      return;
    }
    if (mode === "chat" && !value) {
      setNotice("Tulis pertanyaanmu dulu, atau pilih salah satu gaya ringkasan.");
      return;
    }
    if (mode !== "chat" && !sources.length && value.length < 10 && defaultMode !== "chat") {
      setNotice("Teks terlalu pendek untuk diringkas. Tempel materi yang lebih panjang atau lampirkan file.");
      return;
    }
    await deliver(value, sources);
  }

  async function deliver(value: string, sources: Source[]) {
    setText("");
    store.clear();
    if (await onSubmit({ text: value, mode, sources })) setPicked(null);
    else setText(value);
  }

  async function summarizeRecording() {
    if (quotaSpent()) return;
    const recording = await recorder.finish();
    if (!recording) return;
    const stamp = new Intl.DateTimeFormat("id-ID", { dateStyle: "medium", timeStyle: "short" }).format(new Date());
    const source = await store.addBlob(recording.blob, `Rekaman ${stamp}`, "audio", recording.extension, recording.mime);
    if (!source) return;
    if (mode === "chat") setNotice("Rekaman sudah jadi transkrip. Tulis pertanyaanmu tentang isinya.");
    else await submit([source]);
  }

  async function dictate() {
    const recording = await recorder.finish();
    if (!recording || !user) return;
    setDictating(true);
    try {
      const storagePath = await uploadFile(user.id, recording.blob, recording.extension, recording.mime);
      const result = await postJson<{ text: string }>("/api/extract", {
        kind: "dictation",
        storagePath,
        name: "Dikte",
        mime: recording.mime,
      });
      setText((current) => (current ? `${current.trimEnd()} ${result.text}` : result.text));
      field.current?.focus();
    } catch (error) {
      notify(errorText(error, "Ucapan tidak bisa diubah menjadi teks."), true);
    } finally {
      setDictating(false);
    }
  }

  const message = recorder.error ?? notice;
  const recording = recorder.state !== "idle";

  return (
    <div>
      <form
        onSubmit={(event) => {
          event.preventDefault();
          void submit();
        }}
        className="rounded-3xl border border-line bg-surface p-3 shadow-lg shadow-black/20 transition-colors focus-within:border-link"
      >
        {attachments.length > 0 && (
          <ul aria-label="Lampiran" className="mb-2 flex flex-wrap gap-2">
            {attachments.map((a) => (
              <li
                key={a.key}
                className={`flex max-w-full items-center gap-2 rounded-xl border bg-raised py-1 pr-1 pl-3 text-sm ${a.status === "error" ? "border-danger" : "border-line"}`}
              >
                <Icon name={a.status === "error" ? "alert" : SOURCE_ICON[a.kind]} size={18} />
                <span className="min-w-0">
                  <span className="block max-w-56 truncate font-medium">{a.name}</span>
                  <span
                    role={a.status === "error" ? "alert" : "status"}
                    className={`block max-w-72 text-[13px] ${a.status === "error" ? "text-danger" : "text-ink"}`}
                  >
                    {a.status === "uploading" && "Mengunggah…"}
                    {a.status === "reading" && (a.kind === "audio" ? "Membuat transkrip…" : "Membaca isi…")}
                    {a.status === "ready" && KIND_LABEL[a.kind]}
                    {a.status === "error" && a.error}
                  </span>
                </span>
                <IconButton icon="close" size={16} label={`Hapus lampiran ${a.name}`} onClick={() => store.remove(a)} className="size-8" />
              </li>
            ))}
          </ul>
        )}

        {recording ? (
          <div className="flex flex-wrap items-center gap-x-4 gap-y-3 px-2 py-1">
            <p className="flex min-w-0 flex-1 items-center gap-2 font-medium" role="status">
              <Icon name="mic" className={recorder.state === "recording" ? "text-danger" : ""} />
              <span>{recorder.state === "recording" ? "Merekam" : "Rekaman mencapai batas"}</span>
              <span className="tabular-nums" aria-hidden="true">
                {formatDuration(recorder.seconds)}
                {profile?.plan !== "pro" && ` / ${formatDuration(FREE_RECORDING_SECONDS)}`}
              </span>
            </p>
            <div className="flex flex-wrap gap-2">
              <Button className="h-9 px-3" onClick={recorder.cancel}>
                Batal
              </Button>
              <Button className="h-9 px-3" onClick={() => void dictate()}>
                Jadikan teks
              </Button>
              <Button variant="primary" className="h-9 px-3" onClick={() => void summarizeRecording()}>
                {mode === "chat" ? "Lampirkan" : "Ringkas rekaman"}
              </Button>
            </div>
          </div>
        ) : (
          <>
            <label htmlFor={fieldId} className="sr-only">
              Pesan untuk Ael
            </label>
            <textarea
              id={fieldId}
              ref={field}
              rows={2}
              value={text}
              disabled={dictating}
              placeholder={
                dictating
                  ? "Mengubah ucapan menjadi teks…"
                  : defaultMode === "chat"
                    ? "Tanya Ael tentang materi ini, atau tempel teks/link baru…"
                    : "Tanya Ael apa saja, atau tempel teks/link untuk diringkas…"
              }
              onChange={(event) => {
                setText(event.target.value);
                setNotice(null);
              }}
              onKeyDown={(event) => {
                const touch = matchMedia("(pointer: coarse)").matches;
                if (event.key === "Enter" && !event.shiftKey && !event.nativeEvent.isComposing && !touch) {
                  event.preventDefault();
                  void submit();
                }
              }}
              className="block w-full resize-none bg-transparent px-2 py-1 text-base leading-6 text-ink outline-none placeholder:text-muted sm:text-[15px]"
            />
            <div className="mt-2 flex items-center justify-between gap-2">
              <Menu
                label="Tambah sumber"
                side="top"
                align="start"
                trigger={<Icon name="plus" />}
                triggerClassName="tap inline-flex size-9 items-center justify-center rounded-full text-ink transition-colors hover:bg-raised active:bg-line"
                items={[
                  { label: "Upload file", hint: "PDF, DOCX, atau TXT", icon: <Icon name="file" />, onSelect: () => pickFiles(ACCEPT) },
                  { label: "Tempel link", hint: "Artikel atau YouTube", icon: <Icon name="link" />, onSelect: () => setDialog("link") },
                  { label: "Ambil dari Dokumen", hint: "Sumber yang pernah dipakai", icon: <Icon name="folder" />, onSelect: () => setDialog("library") },
                ]}
              />
              <div className="flex min-w-0 items-center gap-1 sm:gap-2">
                <Menu
                  label={`Mode: ${modeLabel(mode)}`}
                  side="top"
                  trigger={
                    <>
                      <ModeGlyph mode={mode} size={18} />
                      <span className="truncate">{modeLabel(mode)}</span>
                      <Icon name="down" size={16} />
                    </>
                  }
                  triggerClassName="tap flex h-9 max-w-[52vw] items-center gap-2 rounded-full px-3 text-sm text-ink transition-colors hover:bg-raised active:bg-line"
                  items={MODES.map((m) => ({
                    label: m.label,
                    hint: m.hint,
                    icon: <ModeGlyph mode={m.value} />,
                    checked: m.value === mode,
                    onSelect: () => {
                      setPicked(m.value);
                      setNotice(null);
                    },
                  }))}
                />
                <IconButton icon="mic" label="Rekam suara" disabled={streaming || dictating} onClick={() => void recorder.start()} />
                {streaming ? (
                  <button
                    type="button"
                    aria-label="Hentikan jawaban"
                    title="Hentikan jawaban"
                    onClick={onStop}
                    className="tap flex size-9 shrink-0 items-center justify-center rounded-full bg-ink text-canvas transition-colors hover:bg-strong active:opacity-80"
                  >
                    <Icon name="stop" />
                  </button>
                ) : (
                  <button
                    type="submit"
                    aria-label="Kirim"
                    title="Kirim"
                    disabled={!canSend}
                    className="tap flex size-9 shrink-0 items-center justify-center rounded-full bg-brand text-white transition-colors hover:bg-brand-hover hover:text-canvas active:opacity-80 disabled:bg-raised disabled:text-muted"
                  >
                    <Icon name="up" />
                  </button>
                )}
              </div>
            </div>
          </>
        )}
        <input
          ref={files}
          type="file"
          multiple
          hidden
          aria-hidden="true"
          tabIndex={-1}
          accept={ACCEPT}
          onChange={(event) => {
            store.addFiles([...(event.target.files ?? [])]);
            event.target.value = "";
          }}
        />
      </form>

      {message && (
        <p role="alert" className="mt-2 px-2 text-sm text-ink">
          {message}
        </p>
      )}

      {showChips && !recording && (
        <div className="mt-4 flex flex-wrap justify-center gap-2">
          <Chip icon="file" onClick={() => pickFiles(".pdf")}>
            Ringkas PDF
          </Chip>
          <Chip icon="link" onClick={() => setDialog("link")}>
            Ringkas link/YouTube
          </Chip>
          <Chip
            icon="check"
            onClick={() => {
              setPicked("actions");
              field.current?.focus();
            }}
          >
            Buat Action Items
          </Chip>
          <Chip icon="mic" onClick={() => void recorder.start()}>
            Rekam rapat
          </Chip>
        </div>
      )}

      <p className={`px-2 text-center text-xs text-muted ${showChips ? "mt-6" : "mt-2"}`}>
        Ael adalah AI dan bisa melakukan kesalahan. Periksa kembali informasi penting.
      </p>

      <TextDialog
        open={dialog === "link"}
        onClose={() => setDialog(null)}
        title="Tempel link"
        label="Alamat artikel atau video YouTube"
        placeholder="https://"
        hint="Halaman yang butuh login tidak bisa dibaca. Video harus publik."
        type="url"
        action="Lampirkan"
        onSubmit={async (url) => {
          if (!BARE_URL.test(url)) return "Tautan harus diawali http:// atau https://";
          void store.addLink(url);
          return null;
        }}
      />
      <SourcePicker open={dialog === "library"} onClose={() => setDialog(null)} onPick={(source) => void store.addExisting(source)} />
    </div>
  );
}

function Chip({ icon, children, onClick }: { icon: IconName; children: string; onClick: () => void }) {
  return (
    <button
      type="button"
      onClick={onClick}
      className="tap flex h-10 items-center gap-2 rounded-xl border border-line px-3.5 text-sm text-ink transition-colors hover:bg-raised active:bg-line"
    >
      <Icon name={icon} size={18} />
      {children}
    </button>
  );
}

export async function signedDownload(source: Pick<Source, "storage_path" | "name">) {
  const { data, error } = await createClient()
    .storage.from("sources")
    .createSignedUrl(source.storage_path!, 60, { download: source.name });
  if (error) throw error;
  return data.signedUrl;
}
