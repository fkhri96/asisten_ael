"use client";

import Link from "next/link";
import { useSearchParams } from "next/navigation";
import { Suspense, useState } from "react";
import { OtpError } from "@/lib/auth-errors";
import { postOtp } from "@/lib/otp";
import { createClient, rememberSession } from "@/lib/supabase/client";
import {
  checkForm,
  CodeStep,
  Field,
  Heading,
  leaveTo,
  Notice,
  OtherWays,
  SubmitButton,
  TEXT_LINK,
  useAction,
  type Problems,
} from "../parts";

const FROM_CALLBACK: Record<string, string> = {
  "sudah-terdaftar":
    "Akun Google itu sudah dipakai di Ael. Masuk dengan Google untuk membuka riwayatnya. Riwayat tamu di perangkat ini tidak ikut pindah.",
  gagal: "Proses masuk tidak selesai. Coba lagi.",
};

function CallbackNotice() {
  const reason = useSearchParams().get("galat");
  if (!reason) return null;
  return <Notice tone="error">{FROM_CALLBACK[reason] ?? FROM_CALLBACK.gagal}</Notice>;
}

export function SignInForm() {
  const { busy, error, setError, run } = useAction();
  const [problems, setProblems] = useState<Problems>({});
  const [unconfirmed, setUnconfirmed] = useState<string | null>(null);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { values, problems: found, valid } = checkForm(event.currentTarget, false);
    const remember = new FormData(event.currentTarget).has("ingat");
    setProblems(found);
    if (!valid) return;
    void run("masuk", async () => {
      rememberSession(remember);
      const { error: failed } = await createClient().auth.signInWithPassword({ email: values.email, password: values.sandi });
      if (failed?.code === "email_not_confirmed") {
        await postOtp({ aksi: "masuk", email: values.email }).catch((cause: unknown) => {
          // Kode dari pendaftaran barusan masih berlaku, jadi langkah kodenya tetap bisa dibuka.
          if (!(cause instanceof OtpError && cause.code === "tunggu")) throw cause;
        });
        return setUnconfirmed(values.email);
      }
      if (failed) throw failed;
      leaveTo("/");
      return "pindah";
    });
  }

  if (unconfirmed) {
    return (
      <CodeStep
        title="Konfirmasi emailmu"
        email={unconfirmed}
        type="email"
        resend={() => postOtp({ aksi: "masuk", email: unconfirmed })}
        onVerified={() => leaveTo("/")}
        onBack={() => setUnconfirmed(null)}
      />
    );
  }

  return (
    <>
      <Heading title="Selamat datang kembali">Masuk untuk membuka ringkasanmu.</Heading>
      {error ? (
        <Notice tone="error">{error.text}</Notice>
      ) : (
        <Suspense>
          <CallbackNotice />
        </Suspense>
      )}
      {/* method="post" mencegah kata sandi masuk ke alamat halaman jika formulir terkirim sebelum JavaScript siap. */}
      <form method="post" noValidate onSubmit={submit} className="space-y-3">
        <Field label="Email" icon="mail" name="email" type="email" autoComplete="email" problem={problems.email} />
        <Field label="Kata sandi" icon="lock" name="sandi" type="password" autoComplete="current-password" problem={problems.sandi} />
        <div className="flex flex-wrap items-center justify-between gap-x-4">
          <label className="tap flex min-h-11 items-center gap-2.5">
            <input type="checkbox" name="ingat" defaultChecked className="size-5 accent-strong" />
            Ingat saya
          </label>
          <Link href="/lupa-sandi" className={TEXT_LINK}>
            Lupa kata sandi?
          </Link>
        </div>
        <SubmitButton busy={busy === "masuk"} busyLabel="Memeriksa…" disabled={busy !== null}>
          Masuk
        </SubmitButton>
      </form>
      <OtherWays busy={busy} run={run} setError={setError} />
      <p className="mt-3 flex flex-wrap items-center justify-center gap-x-1.5">
        Belum punya akun?
        <Link href="/daftar" className={TEXT_LINK}>
          Buat akun
        </Link>
      </p>
    </>
  );
}
