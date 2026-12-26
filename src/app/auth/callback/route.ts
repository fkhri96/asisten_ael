import { NextResponse, type NextRequest } from "next/server";
import { createClient } from "@/lib/supabase/server";

/**
 * Tujuan kembali dari Google dan dari tautan email. `tujuan` diisi oleh
 * halaman yang meminta emailnya: "email" (konfirmasi) atau "sandi-baru".
 */
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const code = searchParams.get("code");
  const target = searchParams.get("tujuan");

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
      return NextResponse.redirect(new URL(target === "sandi-baru" ? "/sandi-baru" : "/", origin));
    }
  }

  let reason = "gagal";
  if (searchParams.get("error_code") === "identity_already_exists") reason = "sudah-terdaftar";
  // Kode ada tetapi gagal ditukar: tautannya sah, hanya dibuka di browser lain.
  else if (code && target === "email") reason = "email-siap";
  else if (code && target === "sandi-baru") reason = "beda-browser";
  else if (target) reason = "tautan-mati";
  return NextResponse.redirect(new URL(`/masuk?galat=${reason}`, origin));
}
