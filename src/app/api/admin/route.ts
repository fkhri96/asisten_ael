import { ADMIN_PATH } from "@/lib/admin";
import { isAdmin, listAccounts, setPlan } from "@/lib/server/admin";
import { AppError, errorResponse } from "@/lib/server/errors";
import { readBody, uuid } from "@/lib/server/request";

async function requireAdmin() {
  if (!(await isAdmin())) throw new AppError(404, "Halaman ini tidak ada.");
}

export async function GET(request: Request) {
  try {
    if (new URL(request.url).searchParams.has("cek")) return Response.json({ path: (await isAdmin()) ? ADMIN_PATH : null });
    await requireAdmin();
    return Response.json({ accounts: await listAccounts() }, { headers: { "cache-control": "no-store" } });
  } catch (error) {
    return errorResponse(error);
  }
}

export async function POST(request: Request) {
  try {
    // Tipe JSON mewajibkan izin CORS, jadi situs lain tidak bisa memakai sesi admin.
    if (!request.headers.get("content-type")?.startsWith("application/json")) throw new AppError(415, "Permintaan tidak valid.");
    await requireAdmin();
    const body = await readBody(request);
    if (body.plan !== "pro" && body.plan !== "free") throw new AppError(400, "Pilih paket pro atau free.");
    await setPlan(uuid(body.id, "id"), body.plan);
    return Response.json({ ok: true });
  } catch (error) {
    return errorResponse(error);
  }
}
