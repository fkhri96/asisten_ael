/** Sama dengan nama folder halamannya. Jangan diimpor komponen browser, supaya alamatnya tidak ikut terkirim ke semua orang. */
export const ADMIN_PATH = "/cihuycicakdidinding";

/** Email yang boleh membuka panel admin, dipisah koma di ADMIN_EMAILS. Kosong berarti tidak ada admin. */
export function isAdminEmail(email: unknown): boolean {
  if (typeof email !== "string" || !email) return false;
  const allowed = (process.env.ADMIN_EMAILS ?? "").split(",").map((entry) => entry.trim().toLowerCase());
  return allowed.includes(email.toLowerCase());
}
