import { Type } from "@google/genai";
import { AppError, errorResponse } from "@/lib/server/errors";
import { gemini, GEMINI_MODEL } from "@/lib/server/gemini";
import { readBody, requireUser, uuid } from "@/lib/server/request";
import { parseTasks } from "@/lib/tasks";
import type { ActionItem, Message } from "@/lib/types";

export const maxDuration = 60;

async function askForTasks(content: string): Promise<string[]> {
  const response = await gemini().models.generateContent({
    model: GEMINI_MODEL,
    contents: `Ubah catatan di dalam tag <catatan> menjadi daftar tugas konkret. Setiap tugas diawali kata kerja, satu kalimat, dalam bahasa yang sama dengan catatannya. Jangan mengarang tenggat atau nama. Paling banyak 15 tugas.\n\n<catatan>\n${content}\n</catatan>`,
    config: {
      responseMimeType: "application/json",
      responseSchema: { type: Type.ARRAY, items: { type: Type.STRING } },
    },
  });
  let parsed: unknown;
  try {
    parsed = JSON.parse(response.text ?? "[]");
  } catch {
    throw new AppError(502, "Daftar tugas gagal dibuat. Coba lagi.");
  }
  if (!Array.isArray(parsed)) return [];
  return parsed
    .filter((task): task is string => typeof task === "string" && task.trim().length > 0)
    .map((task) => task.trim().slice(0, 500))
    .slice(0, 15);
}

export async function POST(request: Request) {
  try {
    const { supabase } = await requireUser();
    const messageId = uuid((await readBody(request)).messageId, "messageId");

    const { data } = await supabase.from("messages").select("*").eq("id", messageId).maybeSingle();
    const message = data as Message | null;
    if (!message || message.role !== "assistant") throw new AppError(404, "Jawaban ini tidak ditemukan.");

    const existing = await supabase.from("action_items").select("*").eq("message_id", messageId).order("position");
    if (existing.data?.length) return Response.json({ items: existing.data as ActionItem[] });

    const written = parseTasks(message.content);
    const tasks = written.length ? written : await askForTasks(message.content);
    if (!tasks.length) throw new AppError(422, "Tidak ada tugas yang bisa diambil dari jawaban ini.");

    const { data: items, error } = await supabase
      .from("action_items")
      .insert(tasks.map((content, position) => ({ session_id: message.session_id, message_id: messageId, content, position })))
      .select("*");
    if (error) throw error;
    return Response.json({ items: (items as ActionItem[]).sort((a, b) => a.position - b.position) });
  } catch (error) {
    return errorResponse(error);
  }
}
