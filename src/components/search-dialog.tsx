"use client";

import { useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { errorText, formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import { useLibrary } from "./library";
import { Dialog, FIELD } from "./ui";

export function SearchDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} title="Cari riwayat" wide>
      <Search onClose={onClose} />
    </Dialog>
  );
}

type Hit = { session_id: string; content: string };

function snippet(content: string, query: string) {
  const at = content.toLowerCase().indexOf(query.toLowerCase());
  const start = Math.max(0, at - 50);
  const text = content.slice(start, at + query.length + 90).replace(/[#*`>|]/g, "").replace(/\s+/g, " ").trim();
  return `${start > 0 ? "…" : ""}${text}…`;
}

function Search({ onClose }: { onClose: () => void }) {
  const router = useRouter();
  const { sessions } = useLibrary();
  const [query, setQuery] = useState("");
  const [found, setFound] = useState<{ query: string; hits: Hit[]; error?: string } | null>(null);
  const term = query.trim();
  const searching = term.length >= 2 && found?.query !== term;

  useEffect(() => {
    if (term.length < 2) return;
    let active = true;
    const timer = setTimeout(async () => {
      const pattern = `%${term.replace(/[\\%_]/g, "\\$&")}%`;
      const { data, error } = await createClient()
        .from("messages")
        .select("session_id,content")
        .ilike("content", pattern)
        .order("created_at", { ascending: false })
        .limit(60);
      if (!active) return;
      setFound({ query: term, hits: (data ?? []) as Hit[], error: error ? errorText(error, "Pencarian gagal.") : undefined });
    }, 250);
    return () => {
      active = false;
      clearTimeout(timer);
    };
  }, [term]);

  const hits = new Map<string, string>();
  if (term.length >= 2 && found) {
    for (const hit of found.hits) {
      if (!hits.has(hit.session_id) && hit.content.toLowerCase().includes(term.toLowerCase())) {
        hits.set(hit.session_id, snippet(hit.content, term));
      }
    }
  }
  const results = term
    ? sessions.filter((s) => s.title.toLowerCase().includes(term.toLowerCase()) || hits.has(s.id))
    : sessions.slice(0, 8);

  return (
    <>
      <label className="block text-sm font-semibold">
        Kata kunci
        <input
          type="search"
          data-autofocus
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Judul atau isi percakapan"
          className={`${FIELD} mt-1.5 font-normal`}
        />
      </label>
      <p role="status" className="mt-4 mb-1 text-[13px] font-semibold text-muted">
        {!term ? "Terakhir dibuka" : searching ? "Mencari…" : `${results.length} percakapan`}
      </p>
      {found?.error && <p className="text-danger">{found.error}</p>}
      <ul className="-mx-2">
        {results.map((session) => (
          <li key={session.id}>
            <button
              type="button"
              onClick={() => {
                onClose();
                router.push(`/s/${session.id}`);
              }}
              className="w-full rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-raised active:bg-line"
            >
              <span className="flex items-baseline justify-between gap-3">
                <span className="truncate font-medium">{session.title}</span>
                <span className="shrink-0 text-[13px] text-muted">{formatDate(session.updated_at)}</span>
              </span>
              {hits.has(session.id) && <span className="mt-0.5 line-clamp-2 text-sm text-muted">{hits.get(session.id)}</span>}
            </button>
          </li>
        ))}
      </ul>
      {term && !searching && !results.length && (
        <p className="text-muted">Tidak ada percakapan yang memuat &quot;{term}&quot;.</p>
      )}
    </>
  );
}
