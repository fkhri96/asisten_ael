"use client";

import { useEffect, useState } from "react";
import { errorText, formatDate, sourceMeta } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import { SOURCE_COLUMNS, type Source } from "@/lib/types";
import { Icon, SOURCE_ICON } from "./icons";
import { useLibrary } from "./library";
import { Dialog, FIELD, LoadingRows } from "./ui";

export async function fetchSources(): Promise<Source[]> {
  const { data, error } = await createClient()
    .from("sources")
    .select(SOURCE_COLUMNS)
    .not("session_id", "is", null)
    .order("created_at", { ascending: false })
    .limit(1000);
  if (error) throw error;
  return data as Source[];
}

export function SourcePicker({ open, onClose, onPick }: { open: boolean; onClose: () => void; onPick: (source: Source) => void }) {
  return (
    <Dialog open={open} onClose={onClose} title="Ambil dari Dokumen" wide>
      <PickerList
        onPick={(source) => {
          onPick(source);
          onClose();
        }}
      />
    </Dialog>
  );
}

function PickerList({ onPick }: { onPick: (source: Source) => void }) {
  const { folders, sessions } = useLibrary();
  const [sources, setSources] = useState<Source[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");
  const [folder, setFolder] = useState("");

  useEffect(() => {
    fetchSources().then(setSources, (cause) => setError(errorText(cause, "Dokumen tidak bisa dimuat.")));
  }, []);

  const inFolder = new Set(sessions.filter((s) => s.folder_id === folder).map((s) => s.id));
  const shown = (sources ?? []).filter(
    (s) => (!folder || inFolder.has(s.session_id ?? "")) && s.name.toLowerCase().includes(query.trim().toLowerCase()),
  );

  if (error) return <p role="alert" className="text-danger">{error}</p>;
  if (!sources) return <LoadingRows label="Memuat dokumen" />;
  if (!sources.length) return <p className="text-muted">Belum ada dokumen. Sumber yang pernah kamu ringkas akan muncul di sini.</p>;

  return (
    <>
      <div className="flex flex-col gap-3 sm:flex-row">
        <label className="flex-1 text-sm font-semibold">
          Cari nama
          <input value={query} onChange={(event) => setQuery(event.target.value)} className={`${FIELD} mt-1.5 font-normal`} />
        </label>
        <label className="text-sm font-semibold sm:w-44">
          Folder
          <select value={folder} onChange={(event) => setFolder(event.target.value)} className={`${FIELD} mt-1.5 font-normal`}>
            <option value="">Semua folder</option>
            {folders.map((f) => (
              <option key={f.id} value={f.id}>
                {f.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <ul className="mt-3 -mx-2">
        {shown.map((source) => (
          <li key={source.id}>
            <button
              type="button"
              onClick={() => onPick(source)}
              className="flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-raised active:bg-line"
            >
              <Icon name={SOURCE_ICON[source.kind]} />
              <span className="min-w-0 flex-1">
                <span className="block truncate font-medium">{source.name}</span>
                <span className="block text-[13px] text-muted">
                  {sourceMeta(source)}, {formatDate(source.created_at)}
                </span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {!shown.length && <p className="mt-3 text-muted">Tidak ada dokumen yang cocok.</p>}
    </>
  );
}
