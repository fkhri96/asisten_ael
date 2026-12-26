import type { NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/** Alamat relatif menjaga nama host tetap sama, supaya cookie sesi yang baru ditulis ikut terbawa. */
function goTo(path: string) {
  return new Response(null, { status: 303, headers: { Location: path } });
}

/** Tujuan kembali dari Google. */
export async function GET(request: NextRequest) {
  const { searchParams } = request.nextUrl;
  const code = searchParams.get("code");

  if (code) {
    const supabase = await createClient();
    const { data, error } = await supabase.auth.exchangeCodeForSession(code);
    if (!error) {
      // Tamu yang baru menautkan Google masih bernama "Tamu": pakai nama dari Google.
      const meta = data.user.user_metadata as { full_name?: string; name?: string };
      const name = (meta.full_name ?? meta.name)?.trim().slice(0, 80);
      if (name) {
        await supabase.from("profiles").update({ display_name: name }).eq("id", data.user.id).eq("display_name", "Tamu");
      }
      return goTo("/");
    }
  }

  const taken = searchParams.get("error_code") === "identity_already_exists";
  return goTo(`/masuk?galat=${taken ? "sudah-terdaftar" : "gagal"}`);
}
