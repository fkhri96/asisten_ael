"use client";

import Link from "next/link";
import { Icon } from "@/components/icons";
import { createClient, rememberSession } from "@/lib/supabase/client";
import { leaveTo, Notice, orThrow, useAction } from "../(akun)/parts";

export function Start() {
  const { busy, error, run } = useAction();

  const guest = () =>
    run("tamu", async () => {
      rememberSession(true);
      orThrow(await createClient().auth.signInAnonymously());
      leaveTo("/");
      return "pindah";
    });

  return (
    <div className="mt-7">
      {error && <Notice tone="error">{error.text}</Notice>}
      <div className="flex flex-col gap-3 sm:flex-row lg:flex-col xl:flex-row">
        <button
          type="button"
          disabled={busy !== null}
          onClick={() => void guest()}
          className="akun-utama flex h-14 items-center justify-between gap-4 rounded-full pr-2.5 pl-7 text-base font-bold transition-opacity disabled:opacity-60"
        >
          {busy ? "Membuka…" : "Coba tanpa akun"}
          <span className="flex size-9 items-center justify-center rounded-full bg-current/10">
            <Icon name="right" />
          </span>
        </button>
        <Link href="/daftar" className="akun-timbul flex h-14 items-center justify-center rounded-full px-7 text-base font-bold text-strong">
          Buat akun
        </Link>
      </div>
      <p className="mt-3 text-sm text-muted">Tanpa akun, riwayatmu hanya ada di browser ini.</p>
    </div>
  );
}
