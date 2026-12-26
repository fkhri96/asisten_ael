"use client";

import { useState } from "react";
import { downloadPdf } from "@/lib/export";
import { errorText, sourceMeta } from "@/lib/format";
import { modeLabel } from "@/lib/modes";
import type { ActionItem, Message, Mode, Source } from "@/lib/types";
import { useChat, type ChatState } from "./chat";
import { Icon, ModeGlyph, SOURCE_ICON, AelMark, type IconName } from "./icons";
import { useLibrary } from "./library";
import { Markdown } from "./markdown";
import { TaskRow } from "./task-row";
import { Button } from "./ui";

export function Feed({ sessionId, title, chat }: { sessionId: string; title: string; chat: ChatState }) {
  const { retry } = useChat();
  const last = chat.messages.at(-1);
  // Terjadi bila tab ditutup sebelum jawaban pertama tiba.
  const unanswered = !chat.live && !chat.failure && last?.role === "user";

  return (
    <div className="space-y-8">
      {chat.messages.map((message) =>
        message.role === "user" ? (
          <UserMessage key={message.id} message={message} sources={chat.sources} />
        ) : (
          <AssistantMessage
            key={message.id}
            message={message}
            title={title}
            items={chat.items.filter((item) => item.message_id === message.id)}
            busy={Boolean(chat.live)}
          />
        ),
      )}

      {chat.live && (
        <article aria-busy="true" className="flex gap-3 sm:gap-4">
          <AelMark />
          <div className="min-w-0 flex-1">
            <ModeTag mode={chat.live.mode} />
            {chat.live.text ? (
              <Markdown text={chat.live.text} />
            ) : (
              <p className="text-muted">{chat.live.mode === "chat" ? "Membaca sumber dan menyusun jawaban…" : "Membaca materi dan meringkas…"}</p>
            )}
          </div>
        </article>
      )}

      {(chat.failure || unanswered) && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-2xl border border-line bg-surface p-4">
          <Icon name="alert" className="text-danger" />
          <p className="min-w-48 flex-1">{chat.failure?.message ?? "Pesan ini belum terjawab."}</p>
          {(unanswered || chat.failure?.retry) && (
            <Button onClick={() => retry(sessionId)}>
              <Icon name="retry" size={18} />
              Coba lagi
            </Button>
          )}
        </div>
      )}

      <p className="sr-only" role="status">
        {chat.live ? "Ael sedang menulis jawaban." : last?.role === "assistant" && last.status === "done" && !chat.failure ? "Jawaban selesai." : ""}
      </p>
    </div>
  );
}

function ModeTag({ mode }: { mode: Mode }) {
  if (mode === "chat") return null;
  return (
    <p className="mb-3 flex items-center gap-2 text-sm font-medium text-muted">
      <ModeGlyph mode={mode} size={16} />
      {modeLabel(mode)}
    </p>
  );
}

function UserMessage({ message, sources }: { message: Message; sources: Source[] }) {
  const attached = sources.filter((source) => message.source_ids.includes(source.id));
  return (
    <article className="flex flex-col items-end gap-2" aria-label="Pesanmu">
      {attached.map((source) => (
        <SourceCard key={source.id} source={source} />
      ))}
      {message.content && (
        <p className="max-w-[85%] rounded-2xl bg-raised px-4 py-2.5 leading-[1.65] [overflow-wrap:anywhere] whitespace-pre-wrap">
          {message.content}
        </p>
      )}
    </article>
  );
}

function SourceCard({ source }: { source: Source }) {
  const body = (
    <>
      <Icon name={SOURCE_ICON[source.kind]} className="mt-0.5" />
      <span className="min-w-0">
        <span className="block truncate font-medium">{source.name}</span>
        <span className="block text-[13px] text-muted">{sourceMeta(source)}</span>
        {source.kind === "text" && <span className="mt-1 line-clamp-2 text-sm text-muted">{source.excerpt}</span>}
      </span>
      {source.url && <Icon name="external" size={16} className="mt-1 text-muted" />}
    </>
  );
  const style = "flex w-full max-w-sm items-start gap-3 rounded-2xl border border-line bg-surface px-4 py-3";
  return source.url ? (
    <a href={source.url} target="_blank" rel="noopener noreferrer" className={`${style} transition-colors hover:bg-raised`}>
      {body}
    </a>
  ) : (
    <div className={style}>{body}</div>
  );
}

function AssistantMessage({
  message,
  title,
  items,
  busy,
}: {
  message: Message;
  title: string;
  items: ActionItem[];
  busy: boolean;
}) {
  const { send, makeTodo, toggleItem } = useChat();
  const { notify } = useLibrary();
  const [copied, setCopied] = useState(false);
  const [working, setWorking] = useState<"todo" | "pdf" | null>(null);

  async function copy() {
    try {
      await navigator.clipboard.writeText(message.content);
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    } catch {
      notify("Browser menolak akses clipboard. Blok teksnya lalu salin manual.", true);
    }
  }

  async function exportPdf() {
    setWorking("pdf");
    try {
      await downloadPdf(title, `# ${title}\n\n${message.content}`);
    } catch (error) {
      notify(errorText(error, "PDF gagal dibuat."), true);
    }
    setWorking(null);
  }

  return (
    <article className="flex gap-3 sm:gap-4" aria-label="Jawaban Ael">
      <AelMark />
      <div className="min-w-0 flex-1">
        <ModeTag mode={message.mode} />
        <Markdown text={message.content} />
        {message.status === "stopped" && <p className="mt-3 text-sm text-muted">Jawaban ini berhenti sebelum selesai.</p>}

        <div className="mt-3 -ml-2 flex flex-wrap gap-1">
          <Action icon={copied ? "tick" : "copy"} onClick={copy}>
            {copied ? "Tersalin" : "Salin"}
          </Action>
          {!items.length && (
            <Action
              icon="check"
              disabled={working !== null}
              onClick={async () => {
                setWorking("todo");
                await makeTodo(message.session_id, message.id);
                setWorking(null);
              }}
            >
              {working === "todo" ? "Menyusun tugas…" : "Ubah jadi To-Do List"}
            </Action>
          )}
          <Action
            icon="shorten"
            disabled={busy}
            onClick={() =>
              void send({
                sessionId: message.session_id,
                text: "Ringkas jawaban ini jadi lebih pendek, paling panjang separuhnya.",
                mode: "chat",
                sources: [],
                refMessageId: message.id,
              })
            }
          >
            Ringkas Lebih Pendek
          </Action>
          <Action icon="download" disabled={working !== null} onClick={exportPdf}>
            {working === "pdf" ? "Membuat PDF…" : "Ekspor ke PDF"}
          </Action>
        </div>

        {items.length > 0 && (
          <section aria-label="Daftar tugas" className="mt-4 rounded-2xl border border-line bg-surface p-3">
            <h3 className="px-2 pt-1 pb-2 text-sm font-bold text-strong">
              Daftar tugas ({items.filter((i) => i.done).length} dari {items.length} selesai)
            </h3>
            <ul>
              {items.map((item) => (
                <TaskRow key={item.id} item={item} onToggle={() => void toggleItem(item)} />
              ))}
            </ul>
          </section>
        )}
      </div>
    </article>
  );
}

function Action({ icon, children, ...props }: { icon: IconName } & React.ComponentProps<"button">) {
  return (
    <button
      type="button"
      className="tap flex h-8 items-center gap-1.5 rounded-lg px-2 text-[13px] font-medium text-muted transition-colors hover:bg-raised hover:text-ink active:bg-line disabled:opacity-50"
      {...props}
    >
      <Icon name={icon} size={16} />
      {children}
    </button>
  );
}
