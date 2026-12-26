"use client";

import { useState } from "react";
import { useLibrary } from "@/components/library";
import { FilterGroup, SessionList } from "@/components/session-list";
import { Page } from "@/components/shell";
import { EmptyState, LoadingRows } from "@/components/ui";

export function View() {
  const { sessions, status } = useLibrary();
  const [scope, setScope] = useState<"starred" | "all">("starred");
  const [tag, setTag] = useState("");

  const inScope = sessions.filter((s) => scope === "all" || s.starred);
  const tags = [...new Set(inScope.flatMap((s) => s.tags))].sort((a, b) => a.localeCompare(b, "id"));
  const activeTag = tags.includes(tag) ? tag : "";
  const shown = inScope.filter((s) => !activeTag || s.tags.includes(activeTag));

  return (
    <Page title="Koleksi" intro="Ringkasan yang kamu simpan, bisa disaring menurut tag.">
      {status === "loading" ? (
        <LoadingRows label="Memuat koleksi" />
      ) : (
        <>
          <div className="mb-5 space-y-3">
            <FilterGroup
              label="Cakupan"
              value={scope}
              onChange={setScope}
              options={[
                { value: "starred", label: "Tersimpan" },
                { value: "all", label: "Semua ringkasan" },
              ]}
            />
            {tags.length > 0 && (
              <FilterGroup
                label="Tag"
                value={activeTag}
                onChange={setTag}
                options={[{ value: "", label: "Semua tag" }, ...tags.map((t) => ({ value: t, label: `#${t}` }))]}
              />
            )}
          </div>
          {shown.length ? (
            <SessionList sessions={shown} />
          ) : (
            <EmptyState
              title={scope === "starred" ? "Belum ada yang disimpan" : "Belum ada ringkasan"}
              body={
                scope === "starred"
                  ? "Buka sebuah percakapan, lalu pilih Simpan ke Koleksi dari menu titik tiga di kanan atas."
                  : "Buat ringkasan pertamamu lewat tombol Ringkasan Baru."
              }
            />
          )}
        </>
      )}
    </Page>
  );
}
