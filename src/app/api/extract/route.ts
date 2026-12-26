import { AppError, errorResponse } from "@/lib/server/errors";
import { extractAudio, extractFile, extractLink, type Extracted } from "@/lib/server/extract";
import { assertQuotaLeft, getQuota, readBody, requireUser, uuid } from "@/lib/server/request";
import type { ServerClient } from "@/lib/supabase/server";
import { SOURCE_COLUMNS, type Quota, type Source, type SourceRow } from "@/lib/types";

export const maxDuration = 300;

/** Sekitar 375 ribu token, cukup longgar di dalam jendela konteks 1 juta token. */
const MAX_CHARS = 1_500_000;

type NewSource = Pick<SourceRow, "kind" | "name" | "content"> & Partial<Omit<SourceRow, "char_count" | "excerpt">>;

async function saveSource(supabase: ServerClient, source: NewSource): Promise<Source> {
  const { data, error } = await supabase
    .from("sources")
    .insert({
      ...source,
      name: source.name.trim().slice(0, 255) || "Tanpa nama",
      content: source.content.slice(0, MAX_CHARS),
      truncated: source.truncated || source.content.length > MAX_CHARS,
    })
    .select(SOURCE_COLUMNS)
    .single();
  if (error) throw error;
  return data as Source;
}

async function downloadUpload(supabase: ServerClient, userId: string, path: unknown, quota: Quota) {
  if (typeof path !== "string" || !path.startsWith(`${userId}/`)) {
    throw new AppError(400, "Lokasi file tidak valid.");
  }
  const bucket = supabase.storage.from("sources");
  const { data, error } = await bucket.download(path);
  if (error || !data) throw new AppError(404, "File unggahan tidak ditemukan. Unggah lagi.");
  if (data.size > quota.max_bytes) {
    await bucket.remove([path]);
    throw new AppError(413, `Ukuran file melebihi batas ${quota.max_bytes / 1024 / 1024} MB untuk paketmu.`, "size");
  }
  return { path, bytes: new Uint8Array(await data.arrayBuffer()) };
}

function text(value: unknown, fallback = "") {
  return typeof value === "string" ? value : fallback;
}

export async function POST(request: Request) {
  let cleanup: (() => Promise<unknown>) | undefined;
  try {
    const { supabase, userId } = await requireUser();
    const body = await readBody(request);

    if (body.kind === "existing") {
      const { data: original } = await supabase
        .from("sources")
        .select("*")
        .eq("id", uuid(body.sourceId, "sourceId"))
        .maybeSingle();
      if (!original) throw new AppError(404, "Dokumen tidak ditemukan.");
      const { kind, name, url, mime, size_bytes, content, truncated } = original as SourceRow;
      // File asli tetap milik sesi pertama, jadi salinannya tidak menunjuk ke storage.
      return Response.json({
        source: await saveSource(supabase, { kind, name, url, mime, size_bytes, content, truncated }),
      });
    }

    const quota = await getQuota(supabase);

    if (body.kind === "link") {
      assertQuotaLeft(quota);
      const extracted = await extractLink(text(body.url));
      return Response.json({ source: await saveSource(supabase, extracted) });
    }

    if (body.kind !== "file" && body.kind !== "audio" && body.kind !== "dictation") {
      throw new AppError(400, "Jenis sumber tidak dikenal.");
    }

    const { path, bytes } = await downloadUpload(supabase, userId, body.storagePath, quota);
    cleanup = () => supabase.storage.from("sources").remove([path]);
    const mime = text(body.mime, "application/octet-stream").split(";")[0].trim();
    const name = text(body.name, "File");

    if (body.kind === "dictation") {
      const { content } = await extractAudio(bytes, name, mime);
      await cleanup();
      return Response.json({ text: content });
    }

    assertQuotaLeft(quota);
    const extracted: Extracted =
      body.kind === "audio" ? await extractAudio(bytes, name, mime) : await extractFile(bytes, name, mime);
    const source = await saveSource(supabase, { ...extracted, size_bytes: bytes.byteLength, storage_path: path });
    return Response.json({ source });
  } catch (error) {
    await cleanup?.().catch(() => undefined);
    return errorResponse(error);
  }
}
