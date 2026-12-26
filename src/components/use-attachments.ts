"use client";

import { useCallback, useRef, useState } from "react";
import { errorText, KIND_LABEL } from "@/lib/format";
import { createClient } from "@/lib/supabase/client";
import type { Source, SourceKind } from "@/lib/types";
import { postJson } from "./chat";
import { useLibrary } from "./library";

export type Attachment = {
  key: string;
  name: string;
  kind: SourceKind;
  status: "uploading" | "reading" | "ready" | "error";
  error?: string;
  source?: Source;
};

const TYPES: Record<string, string> = {
  pdf: "application/pdf",
  docx: "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
  txt: "text/plain",
};
export const ACCEPT = ".pdf,.docx,.txt";

export async function uploadFile(userId: string, blob: Blob, extension: string, mime: string) {
  const path = `${userId}/${crypto.randomUUID()}.${extension}`;
  const { error } = await createClient().storage.from("sources").upload(path, blob, { contentType: mime });
  if (error) throw new Error(`Unggahan gagal: ${error.message}`);
  return path;
}

export function useAttachments() {
  const { user, quota } = useLibrary();
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const removed = useRef(new Set<string>());

  const discard = useCallback(async (source: Source) => {
    const supabase = createClient();
    if (source.storage_path) await supabase.storage.from("sources").remove([source.storage_path]);
    await supabase.from("sources").delete().eq("id", source.id);
  }, []);

  const add = useCallback(
    async (
      name: string,
      kind: SourceKind,
      work: (step: (status: Attachment["status"]) => void) => Promise<Source>,
    ): Promise<Source | null> => {
      const key = crypto.randomUUID();
      const patch = (change: Partial<Attachment>) =>
        setAttachments((list) => list.map((a) => (a.key === key ? { ...a, ...change } : a)));
      setAttachments((list) => [...list, { key, name, kind, status: "reading" }]);
      try {
        const source = await work((status) => patch({ status }));
        if (removed.current.has(key)) {
          await discard(source);
          return null;
        }
        patch({ status: "ready", source, name: source.name, kind: source.kind });
        return source;
      } catch (error) {
        patch({ status: "error", error: errorText(error, "Sumber ini tidak bisa dibaca.") });
        return null;
      }
    },
    [discard],
  );

  const addBlob = useCallback(
    (blob: Blob, name: string, kind: "file" | "audio", extension: string, mime: string) =>
      add(name, kind, async (step) => {
        if (!user || !quota) throw new Error("Data akun belum siap. Coba lagi sebentar.");
        if (blob.size > quota.max_bytes) {
          throw new Error(`Ukuran ${KIND_LABEL[kind].toLowerCase()} melebihi batas ${quota.max_bytes / 1048576} MB untuk paketmu.`);
        }
        step("uploading");
        const storagePath = await uploadFile(user.id, blob, extension, mime);
        step("reading");
        return (await postJson<{ source: Source }>("/api/extract", { kind, storagePath, name, mime })).source;
      }),
    [add, user, quota],
  );

  const addFiles = useCallback(
    (files: Iterable<File>) => {
      for (const file of files) {
        const extension = file.name.toLowerCase().split(".").pop() ?? "";
        const mime = TYPES[extension];
        if (mime) void addBlob(file, file.name, "file", extension, mime);
        else {
          void add(file.name, "file", async () => {
            throw new Error("Format belum didukung. Gunakan PDF, DOCX, atau TXT.");
          });
        }
      }
    },
    [add, addBlob],
  );

  const addLink = useCallback(
    (url: string) =>
      add(url, /youtu\.?be/.test(url) ? "youtube" : "link", async () => {
        return (await postJson<{ source: Source }>("/api/extract", { kind: "link", url })).source;
      }),
    [add],
  );

  const addExisting = useCallback(
    (source: Source) =>
      add(source.name, source.kind, async () => {
        return (await postJson<{ source: Source }>("/api/extract", { kind: "existing", sourceId: source.id })).source;
      }),
    [add],
  );

  const remove = useCallback(
    (attachment: Attachment) => {
      removed.current.add(attachment.key);
      setAttachments((list) => list.filter((a) => a.key !== attachment.key));
      if (attachment.source) void discard(attachment.source);
    },
    [discard],
  );

  const clear = useCallback(() => setAttachments([]), []);

  return { attachments, addFiles, addBlob, addLink, addExisting, remove, clear };
}

export type Attachments = ReturnType<typeof useAttachments>;
