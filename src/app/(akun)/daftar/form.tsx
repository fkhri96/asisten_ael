"use client";

import Link from "next/link";
import { useState } from "react";
import { PASSWORD_MIN } from "@/lib/auth-errors";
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

export function SignUpForm() {
  const { busy, error, setError, run } = useAction();
  const [problems, setProblems] = useState<Problems>({});
  const [sent, setSent] = useState<{ email: string; password: string } | null>(null);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { values, problems: found, valid } = checkForm(event.currentTarget, true);
    setProblems(found);
    if (!valid) return;
    void run("daftar", async () => {
      rememberSession(true);
      await postOtp({ aksi: "daftar", email: values.email, nama: values.nama, sandi: values.sandi });
      setSent({ email: values.email, password: values.sandi });
    });
  }

  if (sent) {
    return (
      <CodeStep
        email={sent.email}
        type="email"
        resend={() => postOtp({ aksi: "masuk", email: sent.email })}
        onVerified={async () => {
          // Jika email ini pernah didaftarkan tanpa dikonfirmasi, Supabase masih menyimpan kata
          // sandi yang lama. Pada pendaftaran biasa, Supabase menolaknya karena sudah sama.
          await createClient().auth.updateUser({ password: sent.password });
          leaveTo("/");
        }}
        onBack={() => setSent(null)}
      />
    );
  }

  return (
    <>
      <Heading title="Buat akun Ael">Ringkasanmu bisa dibuka lagi di laptop dan HP.</Heading>
      {error && <Notice tone="error">{error.text}</Notice>}
      <form method="post" noValidate onSubmit={submit} className="space-y-3">
        <Field label="Nama" icon="user" name="nama" type="text" autoComplete="name" maxLength={80} problem={problems.nama} />
        <Field label="Email" icon="mail" name="email" type="email" autoComplete="email" problem={problems.email} />
        <Field
          label="Kata sandi"
          icon="lock"
          name="sandi"
          type="password"
          autoComplete="new-password"
          maxLength={72}
          problem={problems.sandi}
          hint={`Minimal ${PASSWORD_MIN} karakter.`}
        />
        <SubmitButton busy={busy === "daftar"} busyLabel="Membuat akun…" disabled={busy !== null}>
          Buat akun
        </SubmitButton>
      </form>
      <OtherWays busy={busy} run={run} setError={setError} />
      <p className="mt-3 flex flex-wrap items-center justify-center gap-x-1.5">
        Sudah punya akun?
        <Link href="/masuk" className={TEXT_LINK}>
          Masuk
        </Link>
      </p>
    </>
  );
}
