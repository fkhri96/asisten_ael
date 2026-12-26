import Link from "next/link";
import { AelMark } from "@/components/icons";

export default function NotFound() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 py-12">
      <title>Halaman tidak ditemukan | Ael</title>
      <AelMark size={40} />
      <h1 className="mt-6 text-[28px] leading-tight font-bold text-strong">Halaman ini tidak ada</h1>
      <p className="mt-2">Alamatnya mungkin salah ketik, atau halamannya sudah dipindahkan.</p>
      <Link href="/" className="tap mt-4 inline-flex items-center self-start font-semibold text-link underline underline-offset-2">
        Kembali ke halaman utama
      </Link>
    </main>
  );
}
