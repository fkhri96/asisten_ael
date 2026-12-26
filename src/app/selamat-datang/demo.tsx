"use client";

import { useState } from "react";
import { ModeGlyph } from "@/components/icons";
import { MODES } from "@/lib/modes";
import type { Mode } from "@/lib/types";

const NOTE =
  "Rapat mingguan toko. Penjualan kopi literan naik, tapi stok botol 1 liter tinggal untuk tiga hari. Pemasok bilang kiriman baru sampai hari Kamis, jadi bagian gudang menghubungi pemasok cadangan hari ini. Foto menu baru kurang terang dan harus diulang Rabu pagi. Mulai minggu depan toko buka pukul 07.00, satu jam lebih awal, karena banyak pelanggan mampir sebelum berangkat kerja. Jadwal jaga disusun ulang dan dibagikan paling lambat Jumat.";

const TASKS = [
  "Hubungi pemasok botol cadangan (gudang, hari ini)",
  "Ulangi foto menu baru (Rabu pagi)",
  "Susun dan bagikan jadwal jaga (paling lambat Jumat)",
];

function Tasks() {
  return (
    <ul className="space-y-1">
      {TASKS.map((task) => (
        <li key={task}>
          <label className="tap flex min-h-9 cursor-pointer items-center gap-3 has-checked:text-muted has-checked:line-through">
            <input type="checkbox" className="size-4.5 shrink-0 accent-strong" />
            {task}
          </label>
        </li>
      ))}
    </ul>
  );
}

const RESULTS: Record<Exclude<Mode, "chat">, React.ReactNode> = {
  bullets: (
    <ul className="list-disc space-y-1.5 pl-5 marker:text-muted">
      <li>
        <strong className="text-strong">Stok botol cukup untuk tiga hari</strong>, sedangkan kiriman pemasok baru sampai Kamis.
      </li>
      <li>
        <strong className="text-strong">Kopi literan makin laris.</strong>
      </li>
      <li>
        <strong className="text-strong">Foto menu diulang</strong> karena kurang terang.
      </li>
      <li>
        <strong className="text-strong">Toko buka pukul 07.00</strong> mulai minggu depan.
      </li>
    </ul>
  ),
  tldr: (
    <p>
      Kopi literan laris sampai stok botol hampir habis, foto menu baru perlu diulang, dan mulai minggu depan toko buka satu jam lebih
      awal.
    </p>
  ),
  actions: <Tasks />,
  eli5: (
    <p>
      Kopi botolan sedang laris, jadi botolnya cepat habis. Sambil menunggu kiriman, toko mencari botol dari penjual lain. Toko juga buka
      lebih pagi supaya orang bisa mampir sebelum kerja.
    </p>
  ),
};

/** Cekung untuk yang dimasukkan, timbul untuk hasilnya, sama seperti di halaman akun. */
export function Demo() {
  const [mode, setMode] = useState<Exclude<Mode, "chat">>("bullets");
  return (
    <section aria-label="Contoh ringkasan">
      <div className="akun-cekung rounded-[28px] px-5 pt-4 pb-14 sm:px-6">
        <h2 className="text-sm font-semibold text-muted">Contoh catatan rapat</h2>
        <p className="mt-1.5 text-sm leading-relaxed">{NOTE}</p>
      </div>
      <div className="akun-timbul gulir-hasil relative -mt-9 rounded-[28px] p-5 sm:mx-5 sm:p-6">
        <div role="group" aria-label="Bentuk hasil" className="grid grid-cols-2 gap-1.5">
          {MODES.map(({ value, label }) => {
            if (value === "chat") return null;
            const active = value === mode;
            return (
              <button
                key={value}
                type="button"
                aria-pressed={active}
                onClick={() => setMode(value)}
                className={`flex min-h-11 items-center gap-2 rounded-2xl px-3 text-left text-sm transition-colors ${active ? "bg-strong font-bold text-[var(--akun-bg)]" : "font-semibold text-ink hover:bg-ink/10 active:bg-ink/15"}`}
              >
                <ModeGlyph mode={value} size={18} className="shrink-0" />
                {label}
              </button>
            );
          })}
        </div>
        <div aria-live="polite" className="mt-4 min-h-48 sm:min-h-36">
          {RESULTS[mode]}
        </div>
      </div>
    </section>
  );
}
