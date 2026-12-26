"use client";

import Link from "next/link";
import { useState } from "react";
import { postOtp } from "@/lib/otp";
import { rememberSession } from "@/lib/supabase/client";
import { checkForm, CodeStep, Field, Heading, leaveTo, Notice, SubmitButton, TEXT_LINK, useAction, type Problems } from "../../parts";

export function CodeSignInForm() {
  const { busy, error, run } = useAction();
  const [problems, setProblems] = useState<Problems>({});
  const [sentTo, setSentTo] = useState<string | null>(null);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { values, problems: found, valid } = checkForm(event.currentTarget, false);
    setProblems(found);
    if (!valid) return;
    void run("kirim", async () => {
      rememberSession(true);
      await postOtp({ aksi: "masuk", email: values.email });
      setSentTo(values.email);
    });
  }

  if (sentTo) {
    return (
      <CodeStep
        email={sentTo}
        type="email"
        resend={() => postOtp({ aksi: "masuk", email: sentTo })}
        onVerified={() => leaveTo("/")}
        onBack={() => setSentTo(null)}
      />
    );
  }

  return (
    <>
      <Heading title="Masuk dengan kode">Tanpa kata sandi. Akun baru dibuat otomatis jika emailmu belum terdaftar.</Heading>
      {error && <Notice tone="error">{error.text}</Notice>}
      <form method="post" noValidate onSubmit={submit} className="space-y-3">
        <Field label="Email" icon="mail" name="email" type="email" autoComplete="email" problem={problems.email} />
        <SubmitButton busy={busy === "kirim"} busyLabel="Mengirim…" disabled={busy !== null}>
          Kirim kode
        </SubmitButton>
      </form>
      <p className="mt-4 text-center">
        <Link href="/masuk" className={TEXT_LINK}>
          Pakai kata sandi
        </Link>
      </p>
    </>
  );
}
