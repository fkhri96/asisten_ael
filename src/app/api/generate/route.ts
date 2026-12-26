import { FinishReason } from "@google/genai";
import { after } from "next/server";
import { DEFAULT_TITLE, isMode, PASTED_TEXT_MIN } from "@/lib/modes";
import { AppError, errorResponse, toAppError } from "@/lib/server/errors";
import { gemini, GEMINI_MODEL } from "@/lib/server/gemini";
import { buildContents, systemPrompt } from "@/lib/server/prompts";
import { assertQuotaLeft, getQuota, readBody, requireUser, uuid } from "@/lib/server/request";
import {
  SOURCE_COLUMNS,
  type ChatSession,
  type Message,
  type Profile,
  type QuotaResult,
  type Source,
  type SourceRow,
  type StreamEvent,
} from "@/lib/types";

export const maxDuration = 300;

const HISTORY_LIMIT = 40;
const MAX_CONTEXT_CHARS = 3_000_000;
const MAX_TEXT_CHARS = 1_500_000;

function firstWords(text: string, max = 60) {
  const line = text.trim().split("\n")[0].replace(/\s+/g, " ").trim();
  return line.length <= max ? line : `${line.slice(0, max).replace(/\s+\S*$/, "")}…`;
}

export async function POST(request: Request) {
  try {
    const { supabase } = await requireUser();
    const body = await readBody(request);
    const sessionId = uuid(body.sessionId, "sessionId");
    const userMessageId = uuid(body.userMessageId, "userMessageId");
    const refMessageId = body.refMessageId ? uuid(body.refMessageId, "refMessageId") : null;
    if (!isMode(body.mode)) throw new AppError(400, "Mode tidak dikenal.");
    let mode = body.mode;
    let text = typeof body.text === "string" ? body.text.trim() : "";
    let sourceIds = Array.isArray(body.sourceIds) ? body.sourceIds.map((id) => uuid(id, "sourceIds")) : [];
    if (text.length > MAX_TEXT_CHARS) throw new AppError(413, "Teks terlalu panjang. Bagi menjadi beberapa bagian.");
    gemini();

    const [{ data: session }, { data: profile }, { data: previous }] = await Promise.all([
      supabase.from("chat_sessions").select("*").eq("id", sessionId).maybeSingle(),
      supabase.from("profiles").select("*").maybeSingle(),
      supabase.from("messages").select("*").eq("id", userMessageId).maybeSingle(),
    ]);
    if (!session) throw new AppError(404, "Percakapan ini tidak ditemukan atau sudah dihapus.");
    if (!profile) throw new AppError(403, "Profil belum terbentuk. Pastikan migrasi database sudah dijalankan.");

    // Coba lagi: pesan pengguna sudah tersimpan, jadi jangan disimpan dua kali.
    const retried = previous as Message | null;
    if (retried) {
      mode = retried.mode;
      text = retried.content;
      sourceIds = retried.source_ids;
    }

    const isSummary = mode !== "chat";
    if (isSummary) assertQuotaLeft(await getQuota(supabase));

    if (sourceIds.length && !retried) {
      const { error } = await supabase
        .from("sources")
        .update({ session_id: sessionId })
        .in("id", sourceIds)
        .is("session_id", null);
      if (error) throw error;
    }

    const newSources: Source[] = [];
    if (!retried) {
      const { data: attached } = await supabase
        .from("sources")
        .select("id")
        .eq("session_id", sessionId)
        .limit(1);
      const hasSources = Boolean(attached?.length);

      if (isSummary && !sourceIds.length && (!hasSources || text.length >= PASTED_TEXT_MIN)) {
        if (text.length < 10) throw new AppError(400, "Teks terlalu pendek untuk diringkas.", "short");
        const { data, error } = await supabase
          .from("sources")
          .insert({ session_id: sessionId, kind: "text", name: firstWords(text) || "Teks tempel", content: text })
          .select(SOURCE_COLUMNS)
          .single();
        if (error) throw error;
        newSources.push(data as Source);
        sourceIds = [(data as Source).id];
        text = "";
      }
      if (!isSummary && !text) throw new AppError(400, "Tulis pertanyaanmu dulu.", "short");
    }

    const [{ data: sourceRows }, { data: recent }] = await Promise.all([
      supabase.from("sources").select("*").eq("session_id", sessionId).order("created_at"),
      supabase
        .from("messages")
        .select("*")
        .eq("session_id", sessionId)
        .order("created_at", { ascending: false })
        .limit(HISTORY_LIMIT),
    ]);
    const sources = (sourceRows ?? []) as SourceRow[];
    if (sources.reduce((total, s) => total + s.content.length, 0) > MAX_CONTEXT_CHARS) {
      throw new AppError(413, "Sumber di percakapan ini sudah terlalu banyak. Mulai ringkasan baru untuk materi berikutnya.");
    }
    const history = ((recent ?? []) as Message[]).reverse().filter((m) => m.id !== userMessageId);
    const reference = refMessageId ? history.find((m) => m.id === refMessageId)?.content : undefined;

    let userMessage = retried;
    if (!userMessage) {
      const { data, error } = await supabase
        .from("messages")
        .insert({ id: userMessageId, session_id: sessionId, role: "user", mode, content: text, source_ids: sourceIds })
        .select("*")
        .single();
      if (error) throw error;
      userMessage = data as Message;
    }
    const current = userMessage;

    const assistantId = crypto.randomUUID();
    const abort = new AbortController();
    const encoder = new TextEncoder();
    let controller!: ReadableStreamDefaultController<Uint8Array>;
    let open = true;
    const stream = new ReadableStream<Uint8Array>({
      start(c) {
        controller = c;
      },
      cancel() {
        open = false;
        abort.abort();
      },
    });
    const send = (event: StreamEvent) => {
      if (open) controller.enqueue(encoder.encode(`${JSON.stringify(event)}\n`));
    };

    const run = async () => {
      let output = "";
      let saved: Message | null = null;
      let quota: QuotaResult | null = null;

      const save = async (status: Message["status"]) => {
        const { data, error } = await supabase
          .from("messages")
          .insert({ id: assistantId, session_id: sessionId, role: "assistant", mode, content: output, status })
          .select("*")
          .single();
        if (error) throw error;
        saved = data as Message;
        return saved;
      };

      try {
        send({ type: "start", userMessage: current, assistantId, newSources });
        const response = await gemini().models.generateContentStream({
          model: GEMINI_MODEL,
          contents: buildContents({ sources, history, current, reference }),
          config: {
            systemInstruction: systemPrompt((profile as Profile).output_language),
            abortSignal: abort.signal,
          },
        });

        let finish: FinishReason | undefined;
        for await (const chunk of response) {
          if (!open) break;
          finish = chunk.candidates?.[0]?.finishReason ?? finish;
          const delta = chunk.text;
          if (!delta) continue;
          // Jatah baru dipotong ketika Gemini benar-benar mulai menjawab,
          // sehingga kegagalan di awal tidak mengurangi kuota pengguna.
          if (isSummary && !quota) {
            const { data, error } = await supabase.rpc("consume_summary_quota");
            if (error) throw error;
            quota = data as QuotaResult;
            if (!quota.allowed) {
              abort.abort();
              throw new AppError(429, "Jatah ringkasan hari ini sudah terpakai. Coba lagi besok.", "quota");
            }
          }
          output += delta;
          send({ type: "delta", text: delta });
        }

        if (!open) {
          if (output) await save("stopped");
          return;
        }
        if (!output.trim()) {
          throw new AppError(
            502,
            finish === FinishReason.SAFETY || finish === FinishReason.PROHIBITED_CONTENT
              ? "Gemini menolak memproses materi ini karena aturan keamanannya."
              : "Gemini tidak memberi jawaban. Coba lagi.",
          );
        }
        send({ type: "done", message: await save(finish === FinishReason.MAX_TOKENS ? "stopped" : "done"), quota });

        if ((session as ChatSession).title === DEFAULT_TITLE) {
          const title = await makeTitle(output, sources[0]?.name ?? text);
          await supabase.from("chat_sessions").update({ title }).eq("id", sessionId);
          send({ type: "title", title });
        }
      } catch (error) {
        if (output && !saved) await save("stopped").catch(console.error);
        if (open) {
          const { message, code } = toAppError(error);
          send({ type: "error", error: message, code });
        }
      } finally {
        if (open) {
          open = false;
          controller.close();
        }
      }
    };

    // `after` menjaga proses tetap hidup sampai jawaban tersimpan, walau tab sudah ditutup.
    const finished = run();
    after(() => finished);

    return new Response(stream, {
      headers: {
        "content-type": "application/x-ndjson; charset=utf-8",
        "cache-control": "no-store",
        "x-accel-buffering": "no",
      },
    });
  } catch (error) {
    return errorResponse(error);
  }
}

async function makeTitle(answer: string, fallback: string): Promise<string> {
  try {
    const response = await gemini().models.generateContent({
      model: GEMINI_MODEL,
      contents: `Buat judul 3 sampai 6 kata untuk catatan berikut, dalam bahasa yang sama dengan catatannya. Jawab hanya dengan judulnya, tanpa tanda kutip dan tanpa titik.\n\n${answer.slice(0, 3000)}`,
      config: { abortSignal: AbortSignal.timeout(15_000) },
    });
    const title = response.text?.trim().split("\n")[0].replace(/^["'#*\s]+|["'*.\s]+$/g, "");
    if (title) return title.slice(0, 160);
  } catch {
    // Judul hanya pelengkap: pakai nama sumber jika gagal dibuat.
  }
  return firstWords(fallback) || DEFAULT_TITLE;
}
