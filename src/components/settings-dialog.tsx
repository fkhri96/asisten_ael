"use client";

import { useEffect, useState } from "react";
import { applyTheme, useStored } from "@/lib/storage-state";
import { createClient, googleEnabled } from "@/lib/supabase/client";
import type { OutputLanguage } from "@/lib/types";
import { useLibrary } from "./library";
import { Button, ConfirmDialog, Dialog, FIELD } from "./ui";

export function SettingsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} title="Pengaturan">
      <Settings />
    </Dialog>
  );
}

const THEMES = [
  ["dark", "Gelap"],
  ["light", "Terang"],
  ["system", "Ikuti perangkat"],
] as const;

function Settings() {
  const { profile, quota, user, updateProfile, notify } = useLibrary();
  const [theme, setTheme] = useStored("theme", "dark");
  const [name, setName] = useState(profile?.display_name ?? "");
  const [leaving, setLeaving] = useState(false);

  useEffect(() => {
    applyTheme(theme);
    if (theme !== "system") return;
    const media = matchMedia("(prefers-color-scheme: light)");
    const update = () => applyTheme("system");
    media.addEventListener("change", update);
    return () => media.removeEventListener("change", update);
  }, [theme]);

  if (!profile || !user) return <p className="text-muted">Data akun belum termuat.</p>;

  const save = async (patch: Parameters<typeof updateProfile>[0], success: string) => {
    const error = await updateProfile(patch);
    notify(error ?? success, Boolean(error));
  };

  async function connectGoogle() {
    if (!(await googleEnabled().catch(() => true))) {
      notify("Login Google belum diaktifkan di Supabase (Authentication > Sign In / Providers).", true);
      return;
    }
    const { error } = await createClient().auth.linkIdentity({
      provider: "google",
      options: { redirectTo: `${location.origin}/auth/callback` },
    });
    if (error) notify(`Akun Google tidak bisa ditautkan: ${error.message}`, true);
  }

  async function signOut() {
    await createClient().auth.signOut({ scope: "local" });
    // Muat ulang penuh supaya data akun di memori ikut hilang.
    // eslint-disable-next-line @next/next/no-location-assign-relative-destination
    location.assign("/masuk");
  }

  return (
    <div className="space-y-6">
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (name.trim()) void save({ display_name: name.trim() }, "Nama tersimpan.");
        }}
      >
        <label htmlFor="nama" className="text-sm font-semibold">
          Nama tampilan
        </label>
        <div className="mt-1.5 flex gap-2">
          <input id="nama" value={name} maxLength={80} autoComplete="name" onChange={(event) => setName(event.target.value)} className={FIELD} />
          <Button type="submit" className="h-11" disabled={!name.trim() || name.trim() === profile.display_name}>
            Simpan
          </Button>
        </div>
      </form>

      <label className="block text-sm font-semibold">
        Bahasa hasil
        <select
          value={profile.output_language}
          onChange={(event) => void save({ output_language: event.target.value as OutputLanguage }, "Bahasa hasil tersimpan.")}
          className={`${FIELD} mt-1.5 font-normal`}
        >
          <option value="id">Bahasa Indonesia</option>
          <option value="en">English</option>
          <option value="source">Sama dengan bahasa sumber</option>
        </select>
      </label>

      <fieldset>
        <legend className="text-sm font-semibold">Tema</legend>
        <div className="mt-1.5 flex flex-wrap gap-x-5 gap-y-1">
          {THEMES.map(([value, label]) => (
            <label key={value} className="tap flex h-9 items-center gap-2">
              <input type="radio" name="tema" value={value} checked={theme === value} onChange={() => setTheme(value)} className="size-4.5 accent-link" />
              {label}
            </label>
          ))}
        </div>
      </fieldset>

      <div>
        <h3 className="text-sm font-semibold">Paket {profile.plan === "pro" ? "Pro" : "Free"}</h3>
        {quota && (
          <p className="mt-1 text-muted">
            {quota.limit === null
              ? `${quota.used} ringkasan hari ini, tanpa batas harian.`
              : `${quota.used} dari ${quota.limit} ringkasan terpakai hari ini.`}{" "}
            Ukuran file sampai {quota.max_bytes / 1048576} MB.
          </p>
        )}
      </div>

      <div className="border-t border-line pt-5">
        <h3 className="text-sm font-semibold">Akun</h3>
        {user.isGuest ? (
          <>
            <p className="mt-1 text-muted">Kamu memakai mode tamu. Tautkan akun Google supaya riwayat ini bisa dibuka di perangkat lain.</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button variant="primary" onClick={() => void connectGoogle()}>
                Tautkan akun Google
              </Button>
              <Button onClick={() => setLeaving(true)}>Keluar</Button>
            </div>
          </>
        ) : (
          <>
            <p className="mt-1 [overflow-wrap:anywhere] text-muted">{user.email}</p>
            <Button className="mt-3" onClick={() => void signOut()}>
              Keluar
            </Button>
          </>
        )}
      </div>

      <ConfirmDialog
        open={leaving}
        onClose={() => setLeaving(false)}
        title="Keluar dari mode tamu?"
        body="Riwayat tamu tidak bisa dibuka lagi setelah keluar. Tautkan akun Google dulu jika ingin menyimpannya."
        action="Keluar dan tinggalkan riwayat"
        onConfirm={signOut}
      />
    </div>
  );
}
