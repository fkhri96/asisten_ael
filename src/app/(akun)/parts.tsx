"use client";

import Link from "next/link";
import { useEffect, useRef, useState } from "react";
import { errorAlert, successAlert, toastAlert } from "@/components/alert";
import { GoogleMark, Icon, type IconName } from "@/components/icons";
import { explainAuthError, OtpError, PASSWORD_MIN } from "@/lib/auth-errors";
import { createClient, googleEnabled, rememberSession } from "@/lib/supabase/client";

/** Muat ulang penuh supaya proxy membaca cookie sesi yang baru. */
export function leaveTo(path: "/" | "/sandi-baru") {
  location.assign(path);
}

/** Sesi sudah tersimpan di titik ini, jadi alert yang gagal dimuat tidak boleh menahan pengguna. */
export async function enterApp(title = "Berhasil masuk") {
  await successAlert(title, "Membuka Ael…", 1500).catch(() => {});
  leaveTo("/");
}

/** Supabase mengembalikan galat sebagai nilai, bukan melemparnya. */
export function orThrow<T extends { error: unknown }>(result: T): T {
  if (result.error) throw result.error;
  return result;
}

/**
 * Menjalankan satu aksi pada satu waktu. Aksi yang mengembalikan "pindah"
 * membiarkan tombolnya terkunci karena halaman sedang ditinggalkan.
 */
export function useAction() {
  const [busy, setBusy] = useState<string | null>(null);
  const [error, setError] = useState<{ text: string; code?: string } | null>(null);

  useEffect(() => {
    // Tombol Kembali dari halaman Google memulihkan halaman ini dalam keadaan terkunci.
    const restore = (event: PageTransitionEvent) => {
      if (event.persisted) setBusy(null);
    };
    window.addEventListener("pageshow", restore);
    return () => window.removeEventListener("pageshow", restore);
  }, []);

  async function run(name: string, action: () => Promise<"pindah" | void>) {
    setBusy(name);
    setError(null);
    try {
      if ((await action()) !== "pindah") setBusy(null);
    } catch (cause) {
      const text = explainAuthError(cause);
      // Pesannya juga tetap tertulis di halaman setelah alert ditutup.
      setError({ text, code: (cause as { code?: string }).code });
      setBusy(null);
      errorAlert("Belum berhasil", text).catch(() => {});
    }
  }
  return { busy, error, run };
}

/** `focus` dipakai saat isi halaman berganti, supaya pembaca layar ikut berpindah. */
export function Heading({ title, children, focus = false }: { title: string; children: React.ReactNode; focus?: boolean }) {
  const ref = useRef<HTMLHeadingElement>(null);
  useEffect(() => {
    if (focus) ref.current?.focus();
  }, [focus]);
  return (
    <div className="mb-6 text-center">
      <h1 ref={ref} tabIndex={-1} className="text-[26px] leading-tight sm:text-[30px] font-bold text-balance text-strong outline-none">
        {title}
      </h1>
      <p className="mt-1.5 text-balance text-muted [overflow-wrap:anywhere]">{children}</p>
    </div>
  );
}

export function Notice({ tone, children }: { tone: "error" | "info"; children: React.ReactNode }) {
  return (
    <div
      role={tone === "error" ? "alert" : "status"}
      className={`mb-4 rounded-2xl border px-4 py-3 text-sm ${tone === "error" ? "border-danger text-danger" : "border-muted text-ink"}`}
    >
      {children}
    </div>
  );
}

export function Field({
  label,
  icon,
  type,
  name,
  problem,
  hint,
  ...props
}: { label: string; icon: IconName; name: string; problem?: string; hint?: string } & React.ComponentProps<"input">) {
  const [shown, setShown] = useState(false);
  const isPassword = type === "password";
  const note = problem ?? hint;
  return (
    <div>
      <div className="akun-cekung flex h-16 items-center rounded-[20px] pr-2">
        <label className="flex h-full min-w-0 flex-1 cursor-text items-center gap-4 pl-5">
          <Icon name={icon} size={22} className="text-muted" />
          <span className="relative h-full min-w-0 flex-1">
            <input
              name={name}
              type={isPassword && shown ? "text" : type}
              placeholder=" "
              aria-invalid={Boolean(problem)}
              aria-describedby={note ? `${name}-catatan` : undefined}
              className="peer absolute inset-x-0 bottom-2.5 w-full bg-transparent text-base text-strong outline-none"
              {...props}
            />
            {/* Label di tengah selama kolom kosong, lalu naik supaya tetap terbaca di atas isian. */}
            <span className="pointer-events-none absolute top-1/2 left-0 -translate-y-1/2 text-base text-muted transition-[top,font-size] duration-150 peer-not-placeholder-shown:top-5 peer-not-placeholder-shown:text-xs peer-autofill:top-5 peer-autofill:text-xs peer-focus:top-5 peer-focus:text-xs">
              {label}
            </span>
          </span>
        </label>
        {isPassword && (
          <button
            type="button"
            aria-label={shown ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
            title={shown ? "Sembunyikan kata sandi" : "Tampilkan kata sandi"}
            onClick={() => setShown(!shown)}
            className="flex size-11 shrink-0 items-center justify-center rounded-xl text-muted transition-colors hover:text-strong active:opacity-70"
          >
            <Icon name={shown ? "eye" : "eyeOff"} size={22} />
          </button>
        )}
      </div>
      {note && (
        <p id={`${name}-catatan`} className={`mt-1.5 px-1 text-sm ${problem ? "text-danger" : "text-muted"}`}>
          {note}
        </p>
      )}
    </div>
  );
}

/** Panah hanya ada di sini: penanda satu-satunya aksi yang membawa ke langkah berikutnya. */
export function SubmitButton({ busy, busyLabel, disabled, children }: { busy: boolean; busyLabel: string; disabled: boolean; children: string }) {
  return (
    <button
      type="submit"
      disabled={disabled}
      className="akun-utama relative flex h-14 w-full items-center justify-center rounded-full text-base font-bold transition-opacity disabled:opacity-60"
    >
      {busy ? busyLabel : children}
      <span className="absolute right-2.5 flex size-9 items-center justify-center rounded-full bg-current/10">
        <Icon name="right" />
      </span>
    </button>
  );
}

export type Problems = Partial<Record<"nama" | "email" | "sandi" | "kode", string>>;

/** Memeriksa isian, lalu memindahkan fokus ke kolom pertama yang perlu diperbaiki. */
export function checkForm(form: HTMLFormElement, passwordIsNew: boolean) {
  const data = new FormData(form);
  const text = (name: string) => String(data.get(name) ?? "");
  const values = { nama: text("nama").trim(), email: text("email").trim(), sandi: text("sandi"), kode: text("kode").replace(/\D/g, "") };
  const problems: Problems = {};
  if (data.has("nama") && !values.nama) problems.nama = "Tulis namamu.";
  if (data.has("email") && !values.email) problems.email = "Tulis emailmu.";
  else if (data.has("email") && !/^\S+@\S+\.\S+$/.test(values.email)) problems.email = "Alamat email belum lengkap, contoh: nama@email.com.";
  if (data.has("sandi") && !values.sandi) problems.sandi = "Tulis kata sandimu.";
  else if (data.has("sandi") && passwordIsNew && values.sandi.length < PASSWORD_MIN) {
    problems.sandi = `Kata sandi minimal ${PASSWORD_MIN} karakter.`;
  }
  // Panjang kode diatur di Supabase, antara 6 dan 10 angka.
  if (data.has("kode") && values.kode.length < 6) problems.kode = "Tulis semua angka dari emailnya.";
  const first = Object.keys(problems)[0];
  if (first) form.querySelector<HTMLInputElement>(`input[name="${first}"]`)?.focus();
  return { values, problems, valid: !first };
}

type Action = ReturnType<typeof useAction>;

export function OtherWays({ busy, run }: Pick<Action, "busy" | "run">) {
  const google = () =>
    run("google", async () => {
      if (!(await googleEnabled())) {
        throw new OtpError("Login Google belum diaktifkan di Supabase (README, langkah 3). Pakai email atau mode tamu dulu.");
      }
      rememberSession(true);
      orThrow(
        await createClient().auth.signInWithOAuth({
          provider: "google",
          options: { redirectTo: `${location.origin}/auth/callback` },
        }),
      );
      return "pindah";
    });

  const guest = () =>
    run("guest", async () => {
      rememberSession(true);
      orThrow(await createClient().auth.signInAnonymously());
      leaveTo("/");
      return "pindah";
    });

  const tile =
    "akun-timbul flex h-[72px] flex-col items-center justify-center gap-1 rounded-[20px] text-sm font-semibold text-strong disabled:opacity-60";
  return (
    <>
      <div className="my-5 flex items-center gap-4 text-sm text-muted">
        <span className="h-px flex-1 bg-line" />
        atau
        <span className="h-px flex-1 bg-line" />
      </div>
      <div className="grid grid-cols-3 gap-3">
        <button type="button" className={tile} disabled={busy !== null} onClick={() => void google()}>
          <GoogleMark />
          {busy === "google" ? "Membuka…" : "Google"}
        </button>
        <Link href="/masuk/kode" className={tile}>
          <Icon name="mail" />
          Kode email
        </Link>
        <button type="button" className={tile} disabled={busy !== null} onClick={() => void guest()}>
          <Icon name="user" />
          {busy === "guest" ? "Membuka…" : "Mode tamu"}
        </button>
      </div>
      <p className="mt-3 text-center text-sm text-muted">Riwayat tamu hanya ada di browser ini.</p>
    </>
  );
}

/** Langkah kedua setelah email dikirim: isi kodenya, tanpa perlu membuka tautan apa pun. */
export function CodeStep({
  email,
  type,
  title = "Cek emailmu",
  resend,
  onVerified,
  onBack,
}: {
  email: string;
  type: "email" | "recovery";
  title?: string;
  resend: () => Promise<void>;
  onVerified: () => void | Promise<void>;
  onBack: () => void;
}) {
  const { busy, error, run } = useAction();
  const [problems, setProblems] = useState<Problems>({});
  const [resent, setResent] = useState(false);

  useEffect(() => {
    toastAlert(`Kode dikirim ke ${email}.`).catch(() => {});
  }, [email]);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { values, problems: found, valid } = checkForm(event.currentTarget, false);
    setProblems(found);
    setResent(false);
    if (!valid) return;
    void run("kode", async () => {
      orThrow(await createClient().auth.verifyOtp({ email, token: values.kode, type }));
      await onVerified();
      return "pindah";
    });
  }

  const sendAgain = () =>
    run("ulang", async () => {
      setResent(false);
      await resend();
      setResent(true);
      toastAlert("Kode baru sudah dikirim.").catch(() => {});
    });

  return (
    <>
      <Heading title={title}>
        Masukkan kode yang dikirim ke <strong className="text-strong">{email}</strong>.
      </Heading>
      {error && <Notice tone="error">{error.text}</Notice>}
      {resent && <Notice tone="info">Kode baru sudah dikirim. Kode sebelumnya tidak berlaku lagi.</Notice>}
      <form method="post" noValidate onSubmit={submit} className="space-y-3">
        <Field
          label="Kode dari email"
          icon="lock"
          name="kode"
          type="text"
          inputMode="numeric"
          autoComplete="one-time-code"
          maxLength={12}
          autoFocus
          problem={problems.kode}
          hint="Belum ada? Periksa folder spam."
        />
        <SubmitButton busy={busy === "kode"} busyLabel="Memeriksa…" disabled={busy !== null}>
          Lanjut
        </SubmitButton>
      </form>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-x-4">
        <button type="button" disabled={busy !== null} onClick={() => void sendAgain()} className={TEXT_LINK}>
          {busy === "ulang" ? "Mengirim…" : "Kirim ulang kode"}
        </button>
        <button type="button" disabled={busy !== null} onClick={onBack} className={TEXT_LINK}>
          Ganti email
        </button>
      </div>
    </>
  );
}

export const TEXT_LINK =
  "tap inline-flex min-h-9 items-center font-semibold text-strong underline underline-offset-4 hover:decoration-2 active:opacity-70 disabled:opacity-60";
