"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { signedDownload } from "@/components/composer";
import { Icon, SOURCE_ICON } from "@/components/icons";
import { useLibrary } from "@/components/library";
import { FilterGroup } from "@/components/session-list";
import { Page } from "@/components/shell";
import { fetchSources } from "@/components/source-picker";
import { Button, EmptyState, FIELD, IconButton, LoadingRows } from "@/components/ui";
import { errorText, formatDate, KIND_LABEL, sourceMeta } from "@/lib/format";
import type { Source, SourceKind } from "@/lib/types";

export function View() {
  const { notify } = useLibrary();
  const [sources, setSources] = useState<Source[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [kind, setKind] = useState<SourceKind | "">("");
  const [query, setQuery] = useState("");

  const load = () =>
    fetchSources().then(
      (list) => {
        setSources(list);
        setError(null);
      },
      (cause) => setError(errorText(cause, "Dokumen tidak bisa dimuat.")),
    );
  useEffect(() => {
    void load();
  }, []);

  const kinds = [...new Set((sources ?? []).map((s) => s.kind))];
  const shown = (sources ?? []).filter(
    (s) => (!kind || s.kind === kind) && s.name.toLowerCase().includes(query.trim().toLowerCase()),
  );

  async function download(source: Source) {
    try {
      location.assign(await signedDownload(source));
    } catch (cause) {
      notify(errorText(cause, "File tidak bisa diunduh."), true);
    }
  }

  return (
    <Page title="Dokumen" intro="Semua materi yang pernah kamu ringkas: file, artikel, video, rekaman, dan teks.">
      {error ? (
        <EmptyState title="Dokumen tidak bisa dimuat" body={error}>
          <Button onClick={() => void load()}>Coba lagi</Button>
        </EmptyState>
      ) : !sources ? (
        <LoadingRows label="Memuat dokumen" />
      ) : !sources.length ? (
        <EmptyState title="Belum ada dokumen" body="File, tautan, dan rekaman yang kamu ringkas akan terkumpul di sini." />
      ) : (
        <>
          <div className="mb-5 space-y-3">
            <label className="block text-sm font-semibold">
              Cari nama dokumen
              <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} className={`${FIELD} mt-1.5 font-normal`} />
            </label>
            {kinds.length > 1 && (
              <FilterGroup
                label="Jenis dokumen"
                value={kind}
                onChange={setKind}
                options={[{ value: "" as const, label: "Semua" }, ...kinds.map((k) => ({ value: k, label: KIND_LABEL[k] }))]}
              />
            )}
          </div>
          <ul className="divide-y divide-line border-y border-line">
            {shown.map((source) => (
              <li key={source.id} className="flex items-center gap-1 py-1">
                <Link
                  href={`/s/${source.session_id}`}
                  className="-ml-2 flex min-w-0 flex-1 items-center gap-3 rounded-xl px-2 py-2.5 transition-colors hover:bg-surface"
                >
                  <Icon name={SOURCE_ICON[source.kind]} />
                  <span className="min-w-0">
                    <span className="block truncate font-semibold text-strong">{source.name}</span>
                    <span className="block text-[13px] text-muted">
                      {sourceMeta(source)}, {formatDate(source.created_at)}
                    </span>
                  </span>
                </Link>
                {source.storage_path && (
                  <IconButton icon="download" label={`Unduh ${source.name}`} onClick={() => void download(source)} />
                )}
                {source.url && (
                  <a
                    href={source.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    aria-label={`Buka ${source.name} di tab baru`}
                    title="Buka tautan asli"
                    className="tap inline-flex size-9 shrink-0 items-center justify-center rounded-full transition-colors hover:bg-raised"
                  >
                    <Icon name="external" />
                  </a>
                )}
              </li>
            ))}
          </ul>
          {!shown.length && <p className="mt-4 text-muted">Tidak ada dokumen yang cocok dengan pencarian ini.</p>}
        </>
      )}
    </Page>
  );
}
