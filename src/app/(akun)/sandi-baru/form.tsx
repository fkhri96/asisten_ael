"use client";

import { useState } from "react";
import { PASSWORD_MIN } from "@/lib/auth-errors";
import { createClient } from "@/lib/supabase/client";
import { checkForm, Field, Heading, leaveTo, Notice, orThrow, SubmitButton, TEXT_LINK, useAction, type Problems } from "../parts";

export function NewPasswordForm() {
  const { busy, error, run } = useAction();
  const [problems, setProblems] = useState<Problems>({});
  const [saved, setSaved] = useState(false);

  function submit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const { values, problems: found, valid } = checkForm(event.currentTarget, true);
    setProblems(found);
    if (!valid) return;
    void run("simpan", async () => {
      orThrow(await createClient().auth.updateUser({ password: values.sandi }));
      setSaved(true);
    });
  }

  if (saved) {
    return (
      <>
        <Heading title="Kata sandi tersimpan" focus>
          Pakai kata sandi ini saat masuk berikutnya.
        </Heading>
        <p className="text-center">
          <button type="button" onClick={() => leaveTo("/")} className={TEXT_LINK}>
            Buka Ael
          </button>
        </p>
      </>
    );
  }

  return (
    <>
      <Heading title="Kata sandi baru">Buat kata sandi untuk masuk dengan emailmu.</Heading>
      {error && <Notice tone="error">{error.text}</Notice>}
      <form method="post" noValidate onSubmit={submit} className="space-y-3">
        <Field
          label="Kata sandi baru"
          icon="lock"
          name="sandi"
          type="password"
          autoComplete="new-password"
          maxLength={72}
          problem={problems.sandi}
          hint={`Minimal ${PASSWORD_MIN} karakter.`}
        />
        <SubmitButton busy={busy === "simpan"} busyLabel="Menyimpan…" disabled={busy !== null}>
          Simpan kata sandi
        </SubmitButton>
      </form>
    </>
  );
}
