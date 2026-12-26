"use client";

import Link from "next/link";
import { useEffect, useLayoutEffect, useRef, useState } from "react";
import { useChat } from "./chat";
import { Composer } from "./composer";
import { Feed } from "./feed";
import { useLibrary } from "./library";
import { SessionActions } from "./session-actions";
import { TopBar } from "./shell";
import { Button, EmptyState, LoadingRows } from "./ui";
import { useAttachments } from "./use-attachments";

const COLUMN = "mx-auto w-full max-w-[800px] px-4";

export function Workspace({ sessionId }: { sessionId: string | null }) {
  const store = useAttachments();
  const { addFiles } = store;
  const [dragging, setDragging] = useState(false);
  const depth = useRef(0);
  const hasFiles = (event: React.DragEvent) => event.dataTransfer.types.includes("Files");

  return (
    <div
      className="relative flex h-full min-h-0 flex-col"
      onDragEnter={(event) => {
        if (!hasFiles(event)) return;
        depth.current += 1;
        setDragging(true);
      }}
      onDragLeave={(event) => {
        if (!hasFiles(event)) return;
        depth.current -= 1;
        if (depth.current <= 0) setDragging(false);
      }}
      onDragOver={(event) => hasFiles(event) && event.preventDefault()}
      onDrop={(event) => {
        if (!hasFiles(event)) return;
        event.preventDefault();
        depth.current = 0;
        setDragging(false);
        addFiles([...event.dataTransfer.files]);
      }}
    >
      {sessionId ? <Conversation id={sessionId} store={store} /> : <Start store={store} />}
      {dragging && (
        <div className="pointer-events-none absolute inset-3 z-20 flex items-center justify-center rounded-3xl border-2 border-dashed border-link bg-canvas/90">
          <p className="text-lg font-bold text-strong">Lepaskan file untuk dilampirkan</p>
        </div>
      )}
    </div>
  );
}

type Store = ReturnType<typeof useAttachments>;

function Start({ store }: { store: Store }) {
  const { profile } = useLibrary();
  const { send, stop } = useChat();
  const name = profile && profile.display_name !== "Tamu" ? profile.display_name.split(" ")[0] : null;

  return (
    <>
      <TopBar />
      <div className="relative flex min-h-0 flex-1 flex-col overflow-y-auto">
        <div className={`${COLUMN} my-auto pt-4 pb-[max(24px,env(safe-area-inset-bottom))]`}>
          <h1 className="mb-7 text-center text-[28px] leading-tight font-semibold text-balance text-strong sm:text-[32px]">
            {name ? `Halo, ${name}. ` : "Halo. "}Apa yang mau diringkas hari ini?
          </h1>
          <Composer
            store={store}
            defaultMode="bullets"
            streaming={false}
            showChips
            onStop={() => stop("")}
            onSubmit={(input) => send({ sessionId: null, ...input })}
          />
        </div>
      </div>
    </>
  );
}

function Conversation({ id, store }: { id: string; store: Store }) {
  const { sessions, status: libraryStatus } = useLibrary();
  const { chats, load, send, stop } = useChat();
  const chat = chats[id];
  const session = sessions.find((s) => s.id === id);
  const scroller = useRef<HTMLDivElement>(null);
  const pinned = useRef(true);
  const ready = libraryStatus === "ready";

  useEffect(() => {
    if (ready) void load(id);
  }, [id, ready, load]);

  // Ikuti teks yang mengalir, kecuali pengguna sedang membaca ke atas.
  const count = chat?.messages.length ?? 0;
  useLayoutEffect(() => {
    pinned.current = true;
  }, [count]);
  useLayoutEffect(() => {
    const element = scroller.current;
    if (element && pinned.current) element.scrollTop = element.scrollHeight;
  }, [count, chat?.live, chat?.failure, chat?.items]);

  const missing = chat?.status === "missing" || (chat?.status === "ready" && ready && !session);
  const answered = Boolean(chat?.messages.some((m) => m.role === "assistant")) || Boolean(chat?.live);

  return (
    <>
      <TopBar title={session?.title}>{session && chat && <SessionActions session={session} chat={chat} />}</TopBar>
      <div
        ref={scroller}
        onScroll={(event) => {
          const { scrollTop, scrollHeight, clientHeight } = event.currentTarget;
          pinned.current = scrollHeight - scrollTop - clientHeight < 80;
        }}
        className="relative flex min-h-0 flex-1 flex-col overflow-y-auto"
      >
        <div className={`${COLUMN} flex-1 pt-4 pb-6`}>
          {missing ? (
            <EmptyState title="Percakapan tidak ditemukan" body="Mungkin sudah dihapus, atau alamatnya salah.">
              <Link href="/" className="font-semibold text-link underline underline-offset-2">
                Mulai ringkasan baru
              </Link>
            </EmptyState>
          ) : chat?.status === "error" ? (
            <EmptyState title="Percakapan tidak bisa dimuat" body="Periksa koneksi internet, lalu coba lagi.">
              <Button onClick={() => void load(id)}>Coba lagi</Button>
            </EmptyState>
          ) : chat?.status === "ready" && session ? (
            <Feed sessionId={id} title={session.title} chat={chat} />
          ) : (
            <LoadingRows label="Memuat percakapan" />
          )}
        </div>
        {!missing && (
          // Gradasi ini membuat teks memudar di belakang prompt bar, bukan terpotong.
          <div className="sticky bottom-0 bg-linear-to-t from-canvas from-80% to-transparent pt-8">
            <div className={`${COLUMN} pb-[max(12px,env(safe-area-inset-bottom))]`}>
              <Composer
                key={id}
                store={store}
                defaultMode={answered ? "chat" : "bullets"}
                streaming={Boolean(chat?.live)}
                onStop={() => stop(id)}
                onSubmit={(input) => send({ sessionId: id, ...input })}
              />
            </div>
          </div>
        )}
      </div>
    </>
  );
}
