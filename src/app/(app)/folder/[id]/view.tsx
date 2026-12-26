"use client";

import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useState } from "react";
import { useLibrary } from "@/components/library";
import { SessionList } from "@/components/session-list";
import { Page } from "@/components/shell";
import { ConfirmDialog, EmptyState, IconButton, LoadingRows, TextDialog } from "@/components/ui";

export function View() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const { folders, sessions, status, saveFolder, deleteFolder, notify } = useLibrary();
  const [dialog, setDialog] = useState<"rename" | "delete" | null>(null);
  const folder = folders.find((f) => f.id === id);
  const inside = sessions.filter((s) => s.folder_id === id);

  if (status === "loading") {
    return (
      <Page title="Folder" intro="Memuat isi folder.">
        <LoadingRows label="Memuat folder" />
      </Page>
    );
  }
  if (!folder) {
    return (
      <Page title="Folder tidak ditemukan" intro="Mungkin sudah dihapus, atau alamatnya salah.">
        <Link href="/folder" className="font-semibold text-link underline underline-offset-2">
          Lihat semua folder
        </Link>
      </Page>
    );
  }

  return (
    <Page
      title={folder.name}
      intro={`${inside.length} percakapan di folder ini.`}
      action={
        <div className="flex">
          <IconButton icon="edit" label="Ubah nama folder" onClick={() => setDialog("rename")} />
          <IconButton icon="trash" label="Hapus folder" onClick={() => setDialog("delete")} />
        </div>
      }
    >
      {inside.length ? (
        <SessionList sessions={inside} showFolder={false} />
      ) : (
        <EmptyState title="Folder ini masih kosong" body="Buka sebuah percakapan, lalu pilih Pindahkan ke folder dari menu titik tiga." />
      )}
      <TextDialog
        open={dialog === "rename"}
        onClose={() => setDialog(null)}
        title="Ubah nama folder"
        label="Nama folder"
        initial={folder.name}
        maxLength={60}
        action="Simpan nama"
        onSubmit={(name) => saveFolder(name, folder.id)}
      />
      <ConfirmDialog
        open={dialog === "delete"}
        onClose={() => setDialog(null)}
        title="Hapus folder ini?"
        body="Percakapan di dalamnya tidak ikut terhapus dan tetap ada di riwayat."
        action="Hapus folder"
        onConfirm={async () => {
          const error = await deleteFolder(folder.id);
          if (error) notify(error, true);
          else router.push("/folder");
        }}
      />
    </Page>
  );
}
