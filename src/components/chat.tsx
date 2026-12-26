"use client";

import { useRouter } from "next/navigation";
import { createContext, useCallback, useContext, useMemo, useRef, useState } from "react";
import { errorText } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import {
  SOURCE_COLUMNS,
  type ActionItem,
  type ChatSession,
  type Message,
  type Mode,
  type Source,
  type StreamEvent,
} from "@/lib/types";
import { useLibrary } from "./library";

type Request = {
  sessionId: string;
  userMessageId: string;
  mode: Mode;
  text: string;
  sourceIds: string[];
  refMessageId?: string;
};

export type ChatState = {
  status: "loading" | "ready" | "missing" | "error";
  messages: Message[];
  sources: Source[];
  items: ActionItem[];
  live: { mode: Mode; text: string } | null;
  failure: { message: string; retry: Request | null } | null;
};

const EMPTY: ChatState = { status: "loading", messages: [], sources: [], items: [], live: null, failure: null };

type SendInput = { sessionId: string | null; text: string; mode: Mode; sources: Source[]; refMessageId?: string };
type Chat = {
  chats: Record<string, ChatState>;
  load: (id: string) => Promise<void>;
  send: (input: SendInput) => Promise<boolean>;
  retry: (id: string) => void;
  stop: (id: string) => void;
  makeTodo: (sessionId: string, messageId: string) => Promise<void>;
  toggleItem: (item: ActionItem) => Promise<void>;
};

const Context = createContext<Chat | null>(null);

export function useChat() {
  const value = useContext(Context);
  if (!value) throw new Error("useChat harus dipakai di dalam ChatProvider");
  return value;
}

class RequestError extends Error {
  constructor(
    message: string,
    public code?: string,
  ) {
    super(message);
  }
}

export async function postJson<T>(url: string, body: unknown, signal?: AbortSignal): Promise<T> {
  const response = await postRaw(url, body, signal);
  return (await response.json()) as T;
}

async function postRaw(url: string, body: unknown, signal?: AbortSignal) {
  const response = await fetch(url, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(body),
    signal,
  });
  if (!response.ok) {
    const data = (await response.json().catch(() => null)) as { error?: string; code?: string } | null;
    throw new RequestError(data?.error ?? `Server menjawab dengan kode ${response.status}. Coba lagi.`, data?.code);
  }
  return response;
}

async function* readEvents(body: ReadableStream<Uint8Array>): AsyncGenerator<StreamEvent> {
  const reader = body.pipeThrough(new TextDecoderStream() as ReadableWritablePair<string, Uint8Array>).getReader();
  let buffer = "";
  for (;;) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += value;
    const lines = buffer.split("\n");
    buffer = lines.pop() ?? "";
    for (const line of lines) if (line) yield JSON.parse(line) as StreamEvent;
  }
  if (buffer.trim()) yield JSON.parse(buffer) as StreamEvent;
}

const FINAL_CODES = new Set(["quota", "short", "auth"]);

export function ChatProvider({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { user, addSession, patchLocal, applyQuota, notify } = useLibrary();
  const [chats, setChats] = useState<Record<string, ChatState>>({});
  const running = useRef(new Map<string, AbortController>());
  const loaded = useRef(new Set<string>());

  const patch = useCallback((id: string, change: (state: ChatState) => ChatState) => {
    setChats((all) => ({ ...all, [id]: change(all[id] ?? EMPTY) }));
  }, []);

  const load = useCallback(
    async (id: string) => {
      if (loaded.current.has(id)) return;
      loaded.current.add(id);
      patch(id, (s) => ({ ...s, status: "loading" }));
      const supabase = createClient();
      const [session, messages, sources, items] = await Promise.all([
        supabase.from("chat_sessions").select("id").eq("id", id).maybeSingle(),
        supabase.from("messages").select("*").eq("session_id", id).order("created_at"),
        supabase.from("sources").select(SOURCE_COLUMNS).eq("session_id", id).order("created_at"),
        supabase.from("action_items").select("*").eq("session_id", id).order("position"),
      ]);
      if (session.error || messages.error || sources.error || items.error) {
        loaded.current.delete(id);
        // 22P02: id di alamat bukan UUID, jadi percakapannya memang tidak ada.
        patch(id, (s) => ({ ...s, status: session.error?.code === "22P02" ? "missing" : "error" }));
        return;
      }
      patch(id, (s) => ({
        ...s,
        status: session.data ? "ready" : "missing",
        messages: messages.data as Message[],
        sources: sources.data as Source[],
        items: items.data as ActionItem[],
      }));
    },
    [patch],
  );

  const run = useCallback(
    async (request: Request) => {
      const { sessionId: id, mode } = request;
      const controller = new AbortController();
      running.current.set(id, controller);
      patch(id, (s) => ({ ...s, live: { mode, text: "" }, failure: null }));

      let text = "";
      let finished = false;
      let assistantId = crypto.randomUUID() as string;
      const addAnswer = (message: Message) =>
        patch(id, (s) => ({ ...s, live: null, messages: [...s.messages.filter((m) => m.id !== message.id), message] }));

      try {
        const response = await postRaw("/api/generate", request, controller.signal);
        for await (const event of readEvents(response.body!)) {
          if (event.type === "start") {
            assistantId = event.assistantId;
            patch(id, (s) => ({
              ...s,
              sources: [...s.sources.filter((x) => !event.newSources.some((n) => n.id === x.id)), ...event.newSources],
              messages: s.messages.map((m) => (m.id === event.userMessage.id ? event.userMessage : m)),
            }));
          } else if (event.type === "delta") {
            text += event.text;
            patch(id, (s) => ({ ...s, live: { mode, text } }));
          } else if (event.type === "done") {
            finished = true;
            running.current.delete(id);
            addAnswer(event.message);
            patchLocal(id, { updated_at: event.message.created_at });
            if (event.quota) applyQuota(event.quota);
          } else if (event.type === "title") {
            patchLocal(id, { title: event.title });
          } else {
            throw new RequestError(event.error, event.code);
          }
        }
        if (!finished) throw new Error("Sambungan terputus sebelum jawaban selesai.");
      } catch (error) {
        if (finished) return;
        running.current.delete(id);
        if (text) {
          addAnswer({
            id: assistantId,
            user_id: "",
            session_id: id,
            role: "assistant",
            mode,
            content: text,
            source_ids: [],
            status: "stopped",
            created_at: new Date().toISOString(),
          });
        }
        if (controller.signal.aborted) {
          if (!text) patch(id, (s) => ({ ...s, live: null, failure: { message: "Dihentikan sebelum ada jawaban.", retry: request } }));
          return;
        }
        const code = error instanceof RequestError ? error.code : undefined;
        patch(id, (s) => ({
          ...s,
          live: null,
          failure: {
            message: errorText(error, "Jawaban gagal dibuat."),
            retry: code && FINAL_CODES.has(code) ? null : request,
          },
        }));
      }
    },
    [patch, patchLocal, applyQuota],
  );

  const send = useCallback(
    async ({ sessionId, text, mode, sources, refMessageId }: SendInput) => {
      if (!user) return false;
      let id = sessionId;
      if (!id) {
        const { data, error } = await createClient().from("chat_sessions").insert({}).select("*").single();
        if (error) {
          notify(errorText(error, "Percakapan baru tidak bisa dibuat."), true);
          return false;
        }
        const session = data as ChatSession;
        id = session.id;
        loaded.current.add(id);
        addSession(session);
        router.push(`/s/${id}`);
      }
      if (running.current.has(id)) return false;

      const request: Request = {
        sessionId: id,
        userMessageId: crypto.randomUUID(),
        mode,
        text,
        sourceIds: sources.map((s) => s.id),
        refMessageId,
      };
      patch(id, (s) => ({
        ...s,
        status: "ready",
        sources: [...s.sources, ...sources],
        messages: [
          ...s.messages,
          {
            id: request.userMessageId,
            user_id: user.id,
            session_id: request.sessionId,
            role: "user",
            mode,
            content: text,
            source_ids: request.sourceIds,
            status: "done",
            created_at: new Date().toISOString(),
          },
        ],
      }));
      void run(request);
      return true;
    },
    [user, notify, addSession, router, patch, run],
  );

  const retry = useCallback(
    (id: string) => {
      const chat = chats[id];
      const last = chat?.messages.at(-1);
      if (running.current.has(id)) return;
      if (chat?.failure?.retry) void run(chat.failure.retry);
      else if (last?.role === "user") {
        void run({ sessionId: id, userMessageId: last.id, mode: last.mode, text: last.content, sourceIds: last.source_ids });
      }
    },
    [chats, run],
  );

  const stop = useCallback((id: string) => running.current.get(id)?.abort(), []);

  const makeTodo = useCallback(
    async (sessionId: string, messageId: string) => {
      try {
        const { items } = await postJson<{ items: ActionItem[] }>("/api/todo", { messageId });
        patch(sessionId, (s) => ({ ...s, items: [...s.items.filter((i) => i.message_id !== messageId), ...items] }));
        notify(`${items.length} tugas masuk ke Action Items.`);
      } catch (error) {
        notify(errorText(error, "Daftar tugas gagal dibuat."), true);
      }
    },
    [patch, notify],
  );

  const toggleItem = useCallback(
    async (item: ActionItem) => {
      const set = (done: boolean) =>
        patch(item.session_id, (s) => ({ ...s, items: s.items.map((i) => (i.id === item.id ? { ...i, done } : i)) }));
      set(!item.done);
      const { error } = await createClient().from("action_items").update({ done: !item.done }).eq("id", item.id);
      if (error) {
        set(item.done);
        notify(errorText(error, "Perubahan tugas tidak tersimpan."), true);
      }
    },
    [patch, notify],
  );

  const value = useMemo(
    () => ({ chats, load, send, retry, stop, makeTodo, toggleItem }),
    [chats, load, send, retry, stop, makeTodo, toggleItem],
  );
  return <Context value={value}>{children}</Context>;
}
