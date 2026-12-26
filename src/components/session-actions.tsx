"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import { conversationMarkdown, downloadMarkdown, downloadPdf } from "@/lib/export";
import { errorText } from "@/lib/format";
import type { ChatSession } from "@/lib/types";
import type { ChatState } from "./chat";
import { Icon } from "./icons";
import { useLibrary } from "./library";
import { ConfirmDialog, Dialog, IconButton, Menu, TextDialog } from "./ui";

export function parseTags(value: string) {
  const tags = value.split(",").map((tag) => tag.trim().replace(/^#/, "").slice(0, 30)).filter(Boolean);
  return tags.filter((tag, i) => tags.findIndex((t) => t.toLowerCase() === tag.toLowerCase()) === i).slice(0, 12);
}

export function SessionActions({ session, chat }: { session: ChatSession; chat: ChatState }) {
  const router = useRouter();
  const { updateSession, deleteSession, notify } = useLibrary();
  const [dialog, setDialog] = useState<"rename" | "folder" | "tags" | "delete" | null>(null);
  const close = () => setDialog(null);
  const empty = !chat.messages.some((m) => m.role === "assistant");

  async function exportAs(kind: "pdf" | "md") {
    const markdown = conversationMarkdown(session.title, chat.messages, chat.sources);
    try {
      if (kind === "md") downloadMarkdown(session.title, markdown);
      else await downloadPdf(session.title, markdown);
    } catch (error) {
      notify(errorText(error, "Ekspor gagal."), true);
    }
  }

  async function toggleStar() {
    const error = await updateSession(session.id, { starred: !session.starred });
    notify(error ?? (session.starred ? "Dikeluarkan dari Koleksi." : "Disimpan ke Koleksi."), Boolean(error));
  }

  const trigger =
    "tap inline-flex size-9 items-center justify-center rounded-full text-ink transition-colors hover:bg-raised active:bg-line disabled:opacity-40";

  return (
    <>
      <Menu
        label="Ekspor percakapan"
        disabled={empty}
        trigger={<Icon name="download" />}
        triggerClassName={trigger}
        items={[
          { label: "PDF", hint: "Siap dicetak atau dibagikan", icon: <Icon name="file" />, onSelect: () => void exportAs("pdf") },
          { label: "Markdown", hint: "Untuk Notion, Obsidian, dan sejenisnya", icon: <Icon name="text" />, onSelect: () => void exportAs("md") },
        ]}
      />
      <IconButton icon="trash" label="Hapus percakapan" onClick={() => setDialog("delete")} />
      <Menu
        label="Menu percakapan"
        trigger={<Icon name="more" />}
        triggerClassName={trigger}
        items={[
          {
            label: session.starred ? "Keluarkan dari Koleksi" : "Simpan ke Koleksi",
            icon: <Icon name="bookmark" />,
            onSelect: () => void toggleStar(),
          },
          { label: "Pindahkan ke folder", icon: <Icon name="folder" />, onSelect: () => setDialog("folder") },
          { label: "Atur tag", icon: <Icon name="tag" />, onSelect: () => setDialog("tags") },
          { label: "Ubah judul", icon: <Icon name="edit" />, onSelect: () => setDialog("rename") },
        ]}
      />

      <TextDialog
        open={dialog === "rename"}
        onClose={close}
        title="Ubah judul"
        label="Judul percakapan"
        initial={session.title}
        maxLength={160}
        action="Simpan judul"
        onSubmit={(title) => updateSession(session.id, { title })}
      />
      <TextDialog
        open={dialog === "tags"}
        onClose={close}
        title="Atur tag"
        label="Tag, pisahkan dengan koma"
        hint="Contoh: kuliah, biologi. Tag bisa dipakai untuk menyaring di Koleksi."
        initial={session.tags.join(", ")}
        action="Simpan tag"
        allowEmpty
        onSubmit={(value) => updateSession(session.id, { tags: parseTags(value) })}
      />
      <Dialog open={dialog === "folder"} onClose={close} title="Pindahkan ke folder">
        <FolderChoices session={session} onDone={close} />
      </Dialog>
      <ConfirmDialog
        open={dialog === "delete"}
        onClose={close}
        title="Hapus percakapan ini?"
        body={`"${session.title}" beserta sumber dan daftar tugasnya akan dihapus permanen.`}
        action="Hapus permanen"
        onConfirm={async () => {
          const error = await deleteSession(session.id);
          if (error) notify(error, true);
          else router.push("/");
        }}
      />
    </>
  );
}

function FolderChoices({ session, onDone }: { session: ChatSession; onDone: () => void }) {
  const { folders, updateSession, saveFolder, notify } = useLibrary();
  const [creating, setCreating] = useState(false);
  const choices = [{ id: null as string | null, name: "Tanpa folder" }, ...folders];

  return (
    <>
      <ul className="-mx-2">
        {choices.map((folder) => (
          <li key={folder.id ?? "none"}>
            <button
              type="button"
              aria-pressed={session.folder_id === folder.id}
              onClick={async () => {
                const error = await updateSession(session.id, { folder_id: folder.id });
                if (error) notify(error, true);
                else onDone();
              }}
              className="tap flex w-full items-center gap-3 rounded-xl px-2 py-2.5 text-left transition-colors hover:bg-raised active:bg-line"
            >
              <Icon name={folder.id ? "folder" : "close"} />
              <span className="min-w-0 flex-1 truncate">{folder.name}</span>
              {session.folder_id === folder.id && <Icon name="tick" size={18} />}
            </button>
          </li>
        ))}
      </ul>
      <button
        type="button"
        onClick={() => setCreating(true)}
        className="tap mt-2 flex items-center gap-2 text-sm font-semibold text-link hover:underline"
      >
        <Icon name="plus" size={18} />
        Buat folder
      </button>
      <TextDialog
        open={creating}
        onClose={() => setCreating(false)}
        title="Buat folder"
        label="Nama folder"
        maxLength={60}
        action="Buat folder"
        onSubmit={(name) => saveFolder(name)}
      />
    </>
  );
}
