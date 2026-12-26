import type { Metadata } from "next";
import { AelMark } from "@/components/icons";

export const metadata: Metadata = { title: "Konfigurasi" };

const VARIABLES = [
  ["NEXT_PUBLIC_SUPABASE_URL", "Alamat proyek, dari Supabase > Project Settings > Data API"],
  ["NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY", "Publishable key, dari Supabase > Project Settings > API Keys"],
  ["GEMINI_API_KEY", "Kunci dari aistudio.google.com/apikey"],
];

export default function ConfigurationPage() {
  return (
    <main className="mx-auto max-w-xl px-6 py-16">
      <p className="mb-6 flex items-center gap-2 text-lg font-bold text-strong">
        <AelMark size={30} />
        Ael
      </p>
      <h1 className="text-[28px] leading-tight font-bold text-strong">Ael belum dikonfigurasi</h1>
      <p className="mt-3">
        Salin <code className="font-mono text-sm">.env.example</code> menjadi <code className="font-mono text-sm">.env.local</code>, isi tiga nilai
        ini, lalu jalankan ulang server.
      </p>
      <dl className="mt-6 divide-y divide-line border-y border-line">
        {VARIABLES.map(([name, description]) => (
          <div key={name} className="py-3.5">
            <dt className="font-mono text-sm [overflow-wrap:anywhere] text-strong">{name}</dt>
            <dd className="mt-0.5 text-muted">{description}</dd>
          </div>
        ))}
      </dl>
      <p className="mt-6">Langkah lengkap, termasuk skema database dan login Google, ada di README.md.</p>
    </main>
  );
}
