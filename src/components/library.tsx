"use client";

import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState } from "react";
import { errorText } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import type { ChatSession, Folder, Profile, Quota, QuotaResult } from "@/lib/types";

type User = { id: string; email: string | null; isGuest: boolean };
type State = {
  status: "loading" | "ready" | "error";
  error: string | null;
  user: User | null;
  profile: Profile | null;
  quota: Quota | null;
  sessions: ChatSession[];
  folders: Folder[];
};
type Toast = { id: number; text: string; danger: boolean };

type Library = State & {
  reload: () => Promise<void>;
  applyQuota: (quota: QuotaResult) => void;
  addSession: (session: ChatSession) => void;
  /** Mengubah state lokal saja, misalnya judul yang sudah disimpan server. */
  patchLocal: (id: string, patch: Partial<ChatSession>) => void;
  updateSession: (id: string, patch: Partial<ChatSession>) => Promise<string | null>;
  deleteSession: (id: string) => Promise<string | null>;
  saveFolder: (name: string, id?: string) => Promise<string | null>;
  deleteFolder: (id: string) => Promise<string | null>;
  updateProfile: (patch: Partial<Pick<Profile, "display_name" | "output_language">>) => Promise<string | null>;
  notify: (text: string, danger?: boolean) => void;
};

const Context = createContext<Library | null>(null);

export function useLibrary() {
  const value = useContext(Context);
  if (!value) throw new Error("useLibrary harus dipakai di dalam LibraryProvider");
  return value;
}

const INITIAL: State = {
  status: "loading",
  error: null,
  user: null,
  profile: null,
  quota: null,
  sessions: [],
  folders: [],
};

const PAGE = 1000;

async function fetchAllSessions() {
  const all: ChatSession[] = [];
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await createClient()
      .from("chat_sessions")
      .select("*")
      .order("updated_at", { ascending: false })
      .range(from, from + PAGE - 1);
    if (error) throw error;
    all.push(...(data as ChatSession[]));
    if (data.length < PAGE) return all;
  }
}

async function fetchLibrary(): Promise<State> {
  const supabase = createClient();
  const { data: auth } = await supabase.auth.getClaims();
  const claims = auth?.claims;
  if (!claims) throw new Error("Sesi berakhir. Muat ulang halaman untuk masuk lagi.");

  const [profile, quota, folders, sessions] = await Promise.all([
    supabase.from("profiles").select("*").eq("id", claims.sub).maybeSingle(),
    supabase.rpc("summary_quota"),
    supabase.from("folders").select("*").order("name"),
    fetchAllSessions(),
  ]);
  const error = profile.error ?? quota.error ?? folders.error;
  if (error) throw error;
  if (!profile.data) throw new Error("Profil belum terbentuk. Pastikan migrasi database sudah dijalankan.");
  return {
    status: "ready",
    error: null,
    user: { id: claims.sub, email: claims.email || null, isGuest: Boolean(claims.is_anonymous) },
    profile: profile.data as Profile,
    quota: quota.data as Quota,
    folders: folders.data as Folder[],
    sessions,
  };
}

/** Lampiran yang tidak jadi dikirim dihapus setelah sehari. */
async function clearStaleDrafts() {
  const supabase = createClient();
  const { data } = await supabase
    .from("sources")
    .select("id,storage_path")
    .is("session_id", null)
    .lt("created_at", new Date(Date.now() - 86_400_000).toISOString());
  if (!data?.length) return;
  const paths = data.flatMap((row) => row.storage_path ?? []);
  if (paths.length) await supabase.storage.from("sources").remove(paths);
  await supabase.from("sources").delete().in("id", data.map((row) => row.id));
}

const byName = (a: Folder, b: Folder) => a.name.localeCompare(b.name, "id");

export function LibraryProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<State>(INITIAL);
  const [toasts, setToasts] = useState<Toast[]>([]);

  const reload = useCallback(async () => {
    try {
      setState(await fetchLibrary());
    } catch (error) {
      setState((s) => ({ ...s, status: "error", error: errorText(error, "Data tidak bisa dimuat.") }));
    }
  }, []);

  useEffect(() => {
    let active = true;
    fetchLibrary().then(
      (next) => {
        if (!active) return;
        setState(next);
        clearStaleDrafts().catch(() => undefined);
      },
      (error) =>
        active && setState((s) => ({ ...s, status: "error", error: errorText(error, "Data tidak bisa dimuat.") })),
    );
    return () => {
      active = false;
    };
  }, []);

  const notify = useCallback((text: string, danger = false) => {
    const id = Date.now() + Math.random();
    setToasts((list) => [...list.slice(-2), { id, text, danger }]);
    setTimeout(() => setToasts((list) => list.filter((t) => t.id !== id)), danger ? 7000 : 3500);
  }, []);

  const actions = useMemo(() => {
    const patchLocal = (id: string, patch: Partial<ChatSession>) =>
      setState((s) => ({
        ...s,
        sessions: s.sessions
          .map((session) => (session.id === id ? { ...session, ...patch } : session))
          .sort((a, b) => b.updated_at.localeCompare(a.updated_at)),
      }));

    return {
      patchLocal,
      applyQuota: (quota: QuotaResult) =>
        setState((s) => (s.quota ? { ...s, quota: { ...s.quota, used: quota.used, limit: quota.limit } } : s)),
      addSession: (session: ChatSession) => setState((s) => ({ ...s, sessions: [session, ...s.sessions] })),

      async updateSession(id: string, patch: Partial<ChatSession>) {
        const { error } = await createClient().from("chat_sessions").update(patch).eq("id", id);
        if (error) return errorText(error, "Perubahan tidak tersimpan.");
        patchLocal(id, patch);
        return null;
      },

      async deleteSession(id: string) {
        const supabase = createClient();
        const { data: files, error: listError } = await supabase
          .from("sources")
          .select("storage_path")
          .eq("session_id", id);
        if (listError) return errorText(listError, "Percakapan tidak terhapus.");
        const { error } = await supabase.from("chat_sessions").delete().eq("id", id);
        if (error) return errorText(error, "Percakapan tidak terhapus.");
        const paths = files.flatMap((row) => row.storage_path ?? []);
        if (paths.length) await supabase.storage.from("sources").remove(paths);
        setState((s) => ({ ...s, sessions: s.sessions.filter((session) => session.id !== id) }));
        return null;
      },

      async saveFolder(name: string, id?: string) {
        const table = createClient().from("folders");
        const query = id ? table.update({ name }).eq("id", id) : table.insert({ name });
        const { data, error } = await query.select("*").single();
        if (error) {
          return error.code === "23505" ? "Sudah ada folder dengan nama ini." : errorText(error, "Folder tidak tersimpan.");
        }
        const folder = data as Folder;
        setState((s) => ({ ...s, folders: [...s.folders.filter((f) => f.id !== folder.id), folder].sort(byName) }));
        return null;
      },

      async deleteFolder(id: string) {
        const { error } = await createClient().from("folders").delete().eq("id", id);
        if (error) return errorText(error, "Folder tidak terhapus.");
        setState((s) => ({
          ...s,
          folders: s.folders.filter((f) => f.id !== id),
          sessions: s.sessions.map((x) => (x.folder_id === id ? { ...x, folder_id: null } : x)),
        }));
        return null;
      },

      async updateProfile(patch: Partial<Pick<Profile, "display_name" | "output_language">>) {
        const supabase = createClient();
        const { data: auth } = await supabase.auth.getClaims();
        if (!auth) return "Sesi berakhir. Muat ulang halaman untuk masuk lagi.";
        const { error } = await supabase.from("profiles").update(patch).eq("id", auth.claims.sub);
        if (error) return errorText(error, "Pengaturan tidak tersimpan.");
        setState((s) => (s.profile ? { ...s, profile: { ...s.profile, ...patch } } : s));
        return null;
      },
    };
  }, []);

  const value = useMemo(() => ({ ...state, ...actions, reload, notify }), [state, actions, reload, notify]);

  return (
    <Context value={value}>
      {children}
      <Toasts toasts={toasts} />
    </Context>
  );
}

function Toasts({ toasts }: { toasts: Toast[] }) {
  const ref = useRef<HTMLDivElement>(null);

  // Popover berada di lapisan teratas browser. Dibuka ulang setiap ada pesan
  // baru supaya tampil di atas dialog yang sedang terbuka.
  useEffect(() => {
    const element = ref.current;
    if (!element) return;
    if (element.matches(":popover-open")) element.hidePopover();
    if (toasts.length) element.showPopover();
  }, [toasts]);

  return (
    <div
      ref={ref}
      popover="manual"
      aria-live="polite"
      className="pointer-events-none fixed inset-x-0 top-4 bottom-auto m-0 w-full flex-col items-center gap-2 bg-transparent px-4 open:flex"
    >
      {toasts.map((toast) => (
        <p
          key={toast.id}
          className={`rounded-xl border bg-raised px-4 py-2.5 text-sm font-medium ${toast.danger ? "border-danger text-danger" : "border-line text-ink"}`}
        >
          {toast.text}
        </p>
      ))}
    </div>
  );
}
