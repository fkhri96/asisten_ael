import Link from "next/link";
import { AelMark, ModeGlyph } from "@/components/icons";
import { ThemeToggle } from "@/components/theme-toggle";
import { MODES } from "@/lib/modes";

function LogoTile({ className = "" }: { className?: string }) {
  return (
    <Link href="/" aria-label="Ael, halaman awal" className={`akun-timbul flex items-center justify-center ${className}`}>
      <AelMark className="size-[64%]" />
    </Link>
  );
}

export default function AccountLayout({ children }: { children: React.ReactNode }) {
  return (
    <div className="akun relative isolate min-h-dvh overflow-clip">
      <div aria-hidden="true" className="absolute inset-0 -z-10">
        <div className="akun-bulatan -top-36 -left-36 size-64 lg:-top-56 lg:-left-48 lg:size-[26rem]" />
        <div className="akun-bulatan top-44 -right-24 size-36 lg:top-1/4 lg:-right-20 lg:size-48" />
        <div className="akun-bulatan -bottom-40 -left-28 size-64 lg:-bottom-56 lg:left-1/4 lg:size-80" />
        <div className="akun-bulatan -right-40 -bottom-48 size-80 lg:-right-48 lg:-bottom-64 lg:size-[30rem]" />
      </div>
      <ThemeToggle className="absolute top-[max(1.25rem,env(safe-area-inset-top))] right-5 z-10" />
      <main className="mx-auto grid min-h-dvh max-w-6xl items-center gap-x-20 px-6 py-8 lg:grid-cols-2 lg:px-12">
        <div className="hidden lg:block">
          <LogoTile className="size-28 rounded-[32px]" />
          <p className="mt-8 text-[40px] leading-[1.15] font-bold text-balance text-strong">Materi panjang, ambil intinya saja.</p>
          <p className="mt-4 max-w-md text-base">
            Masukkan teks, PDF, tautan, atau rekaman suara. Pilih bentuk hasilnya, lalu tanyakan bagian yang belum jelas.
          </p>
          <ul className="mt-6 space-y-2.5">
            {MODES.filter((mode) => mode.value !== "chat").map((mode) => (
              <li key={mode.value} className="flex items-center gap-3">
                <ModeGlyph mode={mode.value} className="text-muted" />
                <span>
                  <span className="font-semibold">{mode.label}</span>
                  <span className="text-muted">, {mode.hint.toLowerCase()}</span>
                </span>
              </li>
            ))}
          </ul>
        </div>
        <div className="mx-auto w-full max-w-[420px]">
          <LogoTile className="mx-auto mb-6 size-24 rounded-[28px] lg:hidden" />
          {children}
        </div>
      </main>
    </div>
  );
}
