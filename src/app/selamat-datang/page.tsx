import type { Metadata } from "next";
import Link from "next/link";
import { AelMark, Icon, type IconName } from "@/components/icons";
import { ThemeToggle } from "@/components/theme-toggle";
import { FREE_RECORDING_SECONDS } from "@/lib/modes";
import { TEXT_LINK } from "../(akun)/parts";
import { Demo } from "./demo";
import { Start } from "./start";
import { Story } from "./story";

export const metadata: Metadata = {
  title: { absolute: "Ael: materi panjang, ambil intinya saja" },
  description: "Ringkas teks, PDF, artikel, video YouTube, dan rekaman suara, lalu tanyakan bagian yang belum jelas.",
};

const SOURCES: { icon: IconName; name: string; note: string }[] = [
  { icon: "text", name: "Teks", note: "Tempel langsung ke kotak chat." },
  { icon: "file", name: "PDF, DOCX, dan TXT", note: "Sampai 5 MB per file. PDF hasil pindaian juga bisa dibaca." },
  { icon: "link", name: "Artikel dan YouTube", note: "Cukup tempel tautannya." },
  { icon: "mic", name: "Rekaman suara", note: `Rekam di browser, sampai ${FREE_RECORDING_SECONDS / 60} menit.` },
];

const AFTER = [
  "Tanyakan bagian yang belum jelas. Jawabannya diambil dari materimu.",
  "Ubah jadi daftar tugas, lalu centang yang sudah selesai.",
  "Unduh sebagai PDF atau Markdown.",
  "Simpan di folder per mata kuliah atau proyek.",
];

export default function WelcomePage() {
  return (
    <div className="akun relative isolate min-h-dvh overflow-clip">
      <div aria-hidden="true" className="absolute inset-0 -z-10">
        <div className="akun-bulatan gulir-bulatan [--geser:360px] -top-36 -left-36 size-64 lg:-top-64 lg:-left-52 lg:size-[26rem]" />
        <div className="akun-bulatan gulir-bulatan [--geser:-160px] top-72 -right-28 size-44 lg:top-96 lg:-right-32 lg:size-72" />
      </div>
      <div className="mx-auto max-w-6xl px-6 lg:px-12">
        <header className="flex items-center gap-3 pt-[max(1.25rem,env(safe-area-inset-top))]">
          <AelMark size={40} />
          <span className="text-xl font-bold text-strong">Ael</span>
          <nav aria-label="Akun" className="ml-auto flex items-center gap-4">
            <Link href="/masuk" className={TEXT_LINK}>
              Masuk
            </Link>
            <ThemeToggle />
          </nav>
        </header>

        <main>
          <div className="grid items-center gap-x-14 gap-y-10 pt-12 pb-16 lg:grid-cols-2 lg:pt-14 lg:pb-24">
            <div>
              <h1 className="text-[34px] leading-[1.12] font-bold text-strong sm:text-5xl lg:text-[43px] xl:text-5xl">
                Materi panjang, <span className="block">ambil intinya saja.</span>
              </h1>
              <p className="mt-5 max-w-md text-base leading-relaxed">
                Masukkan bacaan, tautan, atau rekaman rapat. Ael meringkasnya sesuai bentuk yang kamu pilih, lalu menjawab pertanyaanmu
                tentang isinya.
              </p>
              <Start />
            </div>
            <Demo />
          </div>

          <Story />

          <div className="grid gap-x-14 gap-y-12 border-t border-line pt-12 pb-16 lg:grid-cols-[7fr_5fr] lg:pt-16 lg:pb-20">
            <section aria-labelledby="sumber">
              <h2 id="sumber" className="gulir-muncul text-2xl font-bold text-strong">
                Yang bisa dimasukkan
              </h2>
              <ul className="mt-4 divide-y divide-line">
                {SOURCES.map(({ icon, name, note }) => (
                  <li key={name} className="gulir-muncul flex gap-4 py-4">
                    <Icon name={icon} size={22} className="mt-0.5 shrink-0 text-muted" />
                    <div className="sm:flex sm:flex-1 sm:gap-6">
                      <p className="font-semibold text-strong sm:w-44 sm:shrink-0">{name}</p>
                      <p>{note}</p>
                    </div>
                  </li>
                ))}
              </ul>
            </section>
            <section aria-labelledby="setelahnya">
              <h2 id="setelahnya" className="gulir-muncul text-2xl font-bold text-strong">
                Setelah jadi ringkasan
              </h2>
              <ul className="mt-8 space-y-4">
                {AFTER.map((text) => (
                  <li key={text} className="gulir-muncul flex gap-3">
                    <Icon name="tick" className="gulir-centang mt-0.5 shrink-0 text-strong" />
                    {text}
                  </li>
                ))}
              </ul>
            </section>
          </div>

          <section aria-labelledby="sebelum" className="border-t border-line py-12 lg:grid lg:grid-cols-[5fr_7fr] lg:gap-x-14 lg:py-16">
            <h2 id="sebelum" className="text-2xl font-bold text-strong">
              Sebelum mulai
            </h2>
            <div className="mt-4 max-w-prose space-y-3 lg:mt-0">
              <p>Paket gratis memberi 5 ringkasan per hari. Jatahnya terisi lagi pukul 00.00 WIB.</p>
              <p>Materimu dikirim ke Gemini milik Google untuk diolah, jadi jangan masukkan kata sandi atau data rahasia.</p>
              <p>Ringkasan buatan AI bisa keliru. Periksa lagi angka, nama, dan tenggat yang penting.</p>
            </div>
          </section>
        </main>

        <footer className="flex flex-wrap items-center gap-x-6 border-t border-line pt-4 pb-[max(1.5rem,env(safe-area-inset-bottom))]">
          <span className="mr-auto text-muted">Ael</span>
          <Link href="/daftar" className={TEXT_LINK}>
            Buat akun
          </Link>
          <Link href="/masuk" className={TEXT_LINK}>
            Masuk
          </Link>
        </footer>
      </div>
    </div>
  );
}
