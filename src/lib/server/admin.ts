import "server-only";
import { isAdminEmail } from "@/lib/admin";
import { createClient } from "@/lib/supabase/server";
import type { AdminAccount, Profile } from "@/lib/types";
import { AppError } from "./errors";
import { fromSupabase, serviceClient } from "./service";

const PAGE = 1000;

export async function isAdmin(): Promise<boolean> {
  const supabase = await createClient();
  const { data: token } = await supabase.auth.getClaims();
  if (!isAdminEmail(token?.claims.email)) return false;
  // Isi token bisa tertinggal sampai satu jam, jadi akunnya ditanyakan lagi ke Supabase.
  const { data } = await supabase.auth.getUser();
  return Boolean(data.user?.email_confirmed_at) && !data.user?.is_anonymous && isAdminEmail(data.user?.email);
}

function fromDatabase(error: { code: string; message: string }): Error {
  if (error.code === "42501") {
    return new AppError(503, "Izin panel admin belum dipasang. Jalankan SQL di README bagian Panel admin, sekali saja.", "izin_admin");
  }
  return new Error(`${error.code} ${error.message}`);
}

type Row = Pick<Profile, "id" | "display_name" | "plan">;

async function allProfiles(): Promise<Map<string, Row>> {
  const rows = new Map<string, Row>();
  for (let from = 0; ; from += PAGE) {
    const { data, error } = await serviceClient()
      .from("profiles")
      .select("id, display_name, plan")
      .order("id")
      .range(from, from + PAGE - 1);
    if (error) throw fromDatabase(error);
    for (const row of data as Row[]) rows.set(row.id, row);
    if (data.length < PAGE) return rows;
  }
}

async function allUsers() {
  const { admin } = serviceClient().auth;
  const users = [];
  // nextPage dari supabase-js hanya membaca satu angka (halaman 10 terbaca 1), jadi nomornya dihitung sendiri.
  for (let page = 1; ; page++) {
    const { data, error } = await admin.listUsers({ page, perPage: PAGE });
    if (error) throw fromSupabase(error);
    users.push(...data.users);
    if (!data.users.length || !data.nextPage) return users;
  }
}

/** Tamu dilewati: tanpa email, admin tidak bisa mengenali siapa mereka. */
export async function listAccounts(): Promise<AdminAccount[]> {
  const [profiles, users] = await Promise.all([allProfiles(), allUsers()]);
  return users
    .flatMap((user) => {
      const profile = profiles.get(user.id);
      if (!user.email || user.is_anonymous || !profile) return [];
      return {
        id: user.id,
        email: user.email,
        name: profile.display_name,
        plan: profile.plan,
        created_at: user.created_at,
        confirmed: Boolean(user.email_confirmed_at),
      };
    })
    .sort((a, b) => b.created_at.localeCompare(a.created_at));
}

export async function setPlan(id: string, plan: Profile["plan"]) {
  const { data, error } = await serviceClient().from("profiles").update({ plan }).eq("id", id).select("id");
  if (error) throw fromDatabase(error);
  if (!data.length) throw new AppError(404, "Akun ini sudah tidak ada. Muat ulang daftarnya.");
}
