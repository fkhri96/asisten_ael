"use client";

import Link from "next/link";
import { useState } from "react";
import { postOtp } from "@/lib/otp";
import { rememberSession } from "@/lib/supabase/client";
import { checkForm, CodeStep, Field, Heading, leaveTo, Notice, SubmitButton, TEXT_LINK, useAction, type Problems } from "../parts";

export function ForgotForm() {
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
      await postOtp({ aksi: "sandi", email: values.email });
      setSentTo(values.email);
    });
  }

  if (sentTo) {
    return (
      <CodeStep
        email={sentTo}
        type="recovery"
        resend={() => postOtp({ aksi: "sandi", email: sentTo })}
        onVerified={() => leaveTo("/sandi-baru")}
        onBack={() => setSentTo(null)}
      />
    );
  }

  return (
    <>
      <Heading title="Lupa kata sandi">Tulis email akunmu untuk menerima kode.</Heading>
      {error && <Notice tone="error">{error.text}</Notice>}
      <form method="post" noValidate onSubmit={submit} className="space-y-3">
        <Field label="Email" icon="mail" name="email" type="email" autoComplete="email" problem={problems.email} />
        <SubmitButton busy={busy === "kirim"} busyLabel="Mengirim…" disabled={busy !== null}>
          Kirim kode
        </SubmitButton>
      </form>
      <p className="mt-4 text-center">
        <Link href="/masuk" className={TEXT_LINK}>
          Kembali ke halaman masuk
        </Link>
      </p>
    </>
  );
}
