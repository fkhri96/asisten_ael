import type { Metadata } from "next";
import { Suspense } from "react";
import { ModeGlyph, AelMark } from "@/components/icons";
import { MODES } from "@/lib/modes";
import { SignIn } from "./sign-in";

export const metadata: Metadata = { title: "Masuk" };

export default function SignInPage() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 py-12">
      <p className="flex items-center gap-2 text-lg font-bold text-strong">
        <AelMark size={30} />
        Ael
      </p>
      <h1 className="mt-6 text-[32px] leading-tight font-semibold text-balance text-strong">Materi panjang, ambil intinya saja.</h1>
      <p className="mt-3">
        Masukkan teks, PDF, tautan, atau rekaman suara. Pilih bentuk hasilnya, lalu tanyakan bagian yang belum jelas.
      </p>
      <ul className="mt-6 space-y-2.5">
        {MODES.filter((m) => m.value !== "chat").map((mode) => (
          <li key={mode.value} className="flex items-center gap-3">
            <ModeGlyph mode={mode.value} className="text-muted" />
            <span>
              <span className="font-semibold">{mode.label}</span>
              <span className="text-muted">, {mode.hint.toLowerCase()}</span>
            </span>
          </li>
        ))}
      </ul>
      <Suspense>
        <SignIn />
      </Suspense>
    </main>
  );
}
