/** Ada cookie ini berarti "Ingat saya" tidak dicentang: login berakhir saat browser ditutup. */
export const SHORT_SESSION = "ael-sesi-singkat";

/** Cookie tanpa masa berlaku dihapus browser saat ditutup. maxAge 0 adalah penghapusan, jadi dibiarkan. */
export function untilBrowserCloses<T extends { maxAge?: number; expires?: Date }>(options: T): T {
  if (!options.maxAge) return options;
  const copy = { ...options };
  delete copy.maxAge;
  delete copy.expires;
  return copy;
}
