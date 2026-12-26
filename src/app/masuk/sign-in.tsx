"use client";

import { useSearchParams } from "next/navigation";
import { useState } from "react";
import { Button } from "@/components/ui";
import { createClient, googleEnabled } from "@/lib/supabase/client";

const CALLBACK_ERRORS: Record<string, string> = {
  "sudah-terdaftar":
    "Akun Google itu sudah dipakai di Ael. Masuk dengan Google untuk membuka riwayatnya. Riwayat tamu di perangkat ini tidak ikut pindah.",
  gagal: "Proses masuk tidak selesai. Coba lagi.",
};

function explain(message: string) {
  if (/anonymous sign-ins are disabled/i.test(message)) {
    return "Mode tamu belum diaktifkan di Supabase (Authentication > Sign In / Providers).";
  }
  if (/rate limit/i.test(message)) return "Terlalu banyak percobaan dari jaringan ini. Coba lagi nanti.";
  if (/fetch/i.test(message)) return "Supabase tidak bisa dihubungi. Periksa koneksi internet dan alamat proyeknya.";
  return `Tidak bisa masuk: ${message}`;
}

export function SignIn() {
  const callback = useSearchParams().get("galat");
  const [busy, setBusy] = useState<"google" | "guest" | null>(null);
  const [error, setError] = useState<string | null>(null);
  const shown = error ?? (callback ? (CALLBACK_ERRORS[callback] ?? CALLBACK_ERRORS.gagal) : null);

  async function google() {
    setBusy("google");
    setError(null);
    try {
      if (!(await googleEnabled())) {
        setError("Login Google belum diaktifkan di Supabase (Authentication > Sign In / Providers). Untuk sekarang, pakai Coba sebagai tamu.");
        setBusy(null);
        return;
      }
      const { error: failed } = await createClient().auth.signInWithOAuth({
        provider: "google",
        options: { redirectTo: `${location.origin}/auth/callback` },
      });
      if (failed) throw failed;
    } catch (cause) {
      setError(explain((cause as Error).message));
      setBusy(null);
    }
  }

  async function guest() {
    setBusy("guest");
    setError(null);
    const { error: failed } = await createClient().auth.signInAnonymously();
    if (failed) {
      setError(explain(failed.message));
      setBusy(null);
    } else {
      // Muat ulang penuh supaya proxy membaca cookie sesi yang baru.
      // eslint-disable-next-line @next/next/no-location-assign-relative-destination
      location.assign("/");
    }
  }

  return (
    <div className="mt-8">
      {shown && (
        <p role="alert" className="mb-4 rounded-xl border border-danger px-4 py-3 text-danger">
          {shown}
        </p>
      )}
      <div className="flex flex-col gap-3">
        <Button variant="primary" className="h-12 text-base" disabled={busy !== null} onClick={() => void google()}>
          {busy === "google" ? "Membuka Google…" : "Masuk dengan Google"}
        </Button>
        <Button className="h-12 text-base" disabled={busy !== null} onClick={() => void guest()}>
          {busy === "guest" ? "Menyiapkan…" : "Coba sebagai tamu"}
        </Button>
      </div>
      <p className="mt-4 text-sm text-muted">
        Paket Free: 5 ringkasan per hari, file sampai 5 MB. Riwayat tamu hanya bisa dibuka di browser ini sampai kamu menautkan akun Google.
      </p>
    </div>
  );
}
