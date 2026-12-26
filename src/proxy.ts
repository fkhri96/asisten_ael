import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { ADMIN_PATH, isAdminEmail } from "@/lib/admin";
import { SUPABASE_KEY, SUPABASE_URL, supabaseConfigured } from "@/lib/supabase/env";
import { SHORT_SESSION, untilBrowserCloses } from "@/lib/supabase/remember";

/** Halaman untuk yang belum masuk. /sandi-baru tidak termasuk karena butuh sesi. */
const SIGNED_OUT_PAGES = ["/selamat-datang", "/masuk", "/masuk/kode", "/daftar", "/lupa-sandi"];

/** Alamat yang dibuka sebelum diminta masuk. Dipakai sekali, lalu dihapus. */
const NEXT_PAGE = "ael-lanjut";

function isPublic(pathname: string) {
  return SIGNED_OUT_PAGES.includes(pathname) || pathname.startsWith("/auth/") || pathname === "/api/otp";
}

export async function proxy(request: NextRequest) {
  const { pathname } = request.nextUrl;
  const isApi = pathname.startsWith("/api/");

  if (!supabaseConfigured) {
    if (pathname === "/konfigurasi") return NextResponse.next();
    if (isApi) {
      return NextResponse.json({ error: "Supabase belum dikonfigurasi di .env.local." }, { status: 503 });
    }
    return NextResponse.redirect(new URL("/konfigurasi", request.url));
  }

  const short = request.cookies.has(SHORT_SESSION);
  let response = NextResponse.next({ request });
  const supabase = createServerClient(SUPABASE_URL, SUPABASE_KEY, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll: (list, headers) => {
        for (const { name, value } of list) request.cookies.set(name, value);
        response = NextResponse.next({ request });
        for (const { name, value, options } of list) {
          response.cookies.set(name, value, short ? untilBrowserCloses(options) : options);
        }
        for (const [key, value] of Object.entries(headers ?? {})) response.headers.set(key, value);
      },
    },
  });

  // getClaims memverifikasi JWT dan menyegarkan sesi yang hampir kedaluwarsa.
  const { data } = await supabase.auth.getClaims();
  const signedIn = Boolean(data?.claims);

  const withCookies = (target: NextResponse) => {
    for (const cookie of response.cookies.getAll()) target.cookies.set(cookie);
    return target;
  };
  const redirect = (path: string) => withCookies(NextResponse.redirect(new URL(path, request.url)));

  // Alamat "/" menampilkan halaman sambutan sampai pengunjung masuk.
  if (!signedIn && pathname === "/") {
    return withCookies(NextResponse.rewrite(new URL("/selamat-datang", request.url), { request }));
  }
  if (!signedIn && !isPublic(pathname)) {
    if (isApi) return NextResponse.json({ error: "Sesi berakhir. Masuk lagi untuk melanjutkan." }, { status: 401 });
    const target = redirect("/masuk");
    if (request.headers.get("sec-fetch-dest") === "document") {
      target.cookies.set(NEXT_PAGE, pathname, { path: "/", maxAge: 900, sameSite: "lax", httpOnly: true });
    }
    return target;
  }
  const next = request.cookies.get(NEXT_PAGE)?.value;
  if (signedIn && pathname === "/" && next) {
    // Alamat ke situs lain diabaikan.
    const url = URL.parse(next, request.url);
    const target = redirect(url?.origin === new URL(request.url).origin ? url.pathname : "/");
    target.cookies.delete(NEXT_PAGE);
    return target;
  }
  // Bagi akun lain, panel admin sama dengan alamat yang tidak ada.
  if (signedIn && pathname === ADMIN_PATH && !isAdminEmail(data?.claims.email)) {
    return withCookies(NextResponse.rewrite(new URL("/tidak-ada", request.url), { request }));
  }
  // Tamu yang gagal menautkan Google tetap perlu melihat pesan galatnya.
  const showsError = pathname === "/masuk" && request.nextUrl.searchParams.has("galat");
  if (signedIn && !showsError && (SIGNED_OUT_PAGES.includes(pathname) || pathname === "/konfigurasi")) return redirect("/");
  return response;
}

export const config = {
  matcher: ["/((?!_next/|manifest.webmanifest|icon|apple-icon|.*\\.(?:svg|png|ico)$).*)"],
};
