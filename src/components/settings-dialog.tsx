"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { explainAuthError } from "@/lib/auth-errors";
import { postOtp } from "@/lib/otp";
import { applyTheme, useStored } from "@/lib/storage-state";
import { createClient, googleEnabled } from "@/lib/supabase/client";
import type { OutputLanguage } from "@/lib/types";
import { confirmAlert } from "./alert";
import { useLibrary } from "./library";
import { Button, buttonClass, Dialog, FIELD } from "./ui";

export function SettingsDialog({ open, onClose }: { open: boolean; onClose: () => void }) {
  return (
    <Dialog open={open} onClose={onClose} title="Pengaturan">
      <Settings onClose={onClose} />
    </Dialog>
  );
}

const THEMES = [
  ["dark", "Gelap"],
  ["light", "Terang"],
  ["system", "Ikuti perangkat"],
] as const;

function Settings({ onClose }: { onClose: () => void }) {
  const { profile, quota, user, updateProfile, notify } = useLibrary();
  const [theme, setTheme] = useStored("theme", "dark");
  const [name, setName] = useState(profile?.display_name ?? "");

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

  const leaveAccount = () =>
    confirmAlert({
      title: "Keluar dari Ael?",
      body: "Riwayatmu tetap tersimpan dan bisa dibuka lagi setelah masuk.",
      action: "Keluar",
      run: signOut,
    });

  const leaveGuest = () =>
    confirmAlert({
      title: "Keluar dari mode tamu?",
      body: "Riwayat tamu tidak bisa dibuka lagi setelah keluar. Simpan dengan email atau Google dulu jika ingin menyimpannya.",
      action: "Keluar dan tinggalkan riwayat",
      run: signOut,
    });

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
            <p className="mt-1 text-muted">
              Kamu memakai mode tamu. Simpan dengan email atau Google supaya riwayat ini bisa dibuka di perangkat lain.
            </p>
            <GuestEmail />
            <div className="mt-3 flex flex-wrap gap-2">
              <Button onClick={() => void connectGoogle()}>Tautkan akun Google</Button>
              <Button onClick={() => void leaveGuest()}>Keluar</Button>
            </div>
          </>
        ) : (
          <>
            <p className="mt-1 [overflow-wrap:anywhere] text-muted">{user.email}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <Button onClick={() => void leaveAccount()}>Keluar</Button>
              <AdminLink onOpen={onClose} />
            </div>
          </>
        )}
      </div>

    </div>
  );
}

/** Hanya muncul jika server mengenali akun ini sebagai admin. */
function AdminLink({ onOpen }: { onOpen: () => void }) {
  const [path, setPath] = useState<string | null>(null);
  useEffect(() => {
    const abort = new AbortController();
    fetch("/api/admin?cek", { signal: abort.signal })
      .then((response) => response.json())
      .then((body: { path?: string | null }) => setPath(body.path ?? null))
      .catch(() => {});
    return () => abort.abort();
  }, []);
  if (!path) return null;
  return (
    <Link href={path} onClick={onOpen} className={buttonClass("quiet")}>
      Panel admin
    </Link>
  );
}

/** Mengubah akun tamu menjadi akun email. Id penggunanya tetap, jadi seluruh riwayat ikut. */
function GuestEmail() {
  const { notify } = useLibrary();
  const [value, setValue] = useState("");
  const [email, setEmail] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);

  async function submit(event: React.FormEvent) {
    event.preventDefault();
    setBusy(true);
    const entry = value.trim();
    try {
      if (email) {
        await postOtp({ aksi: "tamu-simpan", kode: entry.replace(/\D/g, "") });
        // Token yang lama masih bertanda tamu. Muat ulang penuh supaya seluruh aplikasi ikut berganti.
        await createClient().auth.refreshSession();
        location.reload();
        return;
      }
      await postOtp({ aksi: "tamu", email: entry });
    } catch (cause) {
      return notify(explainAuthError(cause), true);
    } finally {
      setBusy(false);
    }
    setEmail(entry);
    setValue("");
    notify(`Kode dikirim ke ${entry}.`);
  }

  return (
    <form className="mt-3" onSubmit={(event) => void submit(event)}>
      <label htmlFor="simpan-tamu" className="text-sm font-semibold">
        {email ? "Kode dari email" : "Email"}
      </label>
      <div className="mt-1.5 flex gap-2">
        <input
          id="simpan-tamu"
          key={email ? "kode" : "email"}
          type={email ? "text" : "email"}
          inputMode={email ? "numeric" : "email"}
          autoComplete={email ? "one-time-code" : "email"}
          required
          value={value}
          onChange={(event) => setValue(event.target.value)}
          className={FIELD}
        />
        <Button type="submit" variant="primary" className="h-11 shrink-0" disabled={busy || !value.trim()}>
          {busy ? "Menunggu…" : email ? "Simpan riwayat" : "Kirim kode"}
        </Button>
      </div>
      {email && (
        <button
          type="button"
          onClick={() => {
            setEmail(null);
            setValue(email);
          }}
          className="tap mt-1.5 inline-flex min-h-9 items-center text-sm underline underline-offset-4"
        >
          Ganti email atau kirim ulang
        </button>
      )}
    </form>
  );
}
