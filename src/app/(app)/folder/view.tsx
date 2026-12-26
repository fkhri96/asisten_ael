"use client";

import Link from "next/link";
import { useState } from "react";
import { Icon } from "@/components/icons";
import { useLibrary } from "@/components/library";
import { Page } from "@/components/shell";
import { Button, EmptyState, LoadingRows, TextDialog } from "@/components/ui";

export function View() {
  const { folders, sessions, status, saveFolder } = useLibrary();
  const [creating, setCreating] = useState(false);

  return (
    <Page
      title="Folder"
      intro="Kelompokkan percakapan menurut mata kuliah, proyek, atau topik."
      action={
        <Button variant="primary" onClick={() => setCreating(true)}>
          <Icon name="plus" size={18} />
          Buat folder
        </Button>
      }
    >
      {status === "loading" ? (
        <LoadingRows label="Memuat folder" />
      ) : folders.length ? (
        <ul className="divide-y divide-line border-y border-line">
          {folders.map((folder) => (
            <li key={folder.id}>
              <Link href={`/folder/${folder.id}`} className="-mx-2 flex items-center gap-3 rounded-xl px-2 py-3.5 transition-colors hover:bg-surface">
                <Icon name="folder" />
                <span className="min-w-0 flex-1 truncate font-semibold text-strong">{folder.name}</span>
                <span className="text-[13px] text-muted">{sessions.filter((s) => s.folder_id === folder.id).length} percakapan</span>
              </Link>
            </li>
          ))}
        </ul>
      ) : (
        <EmptyState title="Belum ada folder" body="Buat folder, lalu pindahkan percakapan ke dalamnya lewat menu titik tiga di percakapan itu." />
      )}
      <TextDialog
        open={creating}
        onClose={() => setCreating(false)}
        title="Buat folder"
        label="Nama folder"
        maxLength={60}
        action="Buat folder"
        onSubmit={(name) => saveFolder(name)}
      />
    </Page>
  );
}
