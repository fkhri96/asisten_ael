import type { CSSProperties } from "react";

/** Tanda bintang membatasi bagian yang disorot. */
const TEXT =
  "Fotosintesis adalah *cara tumbuhan membuat makanannya sendiri*. Prosesnya berlangsung *di kloroplas*, bagian sel yang mengandung klorofil. Klorofil menangkap cahaya matahari, lalu energinya dipakai untuk *mengubah air dan karbon dioksida menjadi glukosa*. Sebagian glukosa langsung dipakai, dan sisanya *disimpan sebagai pati*. *Oksigen yang kita hirup* adalah hasil sampingannya, yang dilepas lewat stomata di permukaan daun.";

const POINTS = [
  "Tumbuhan membuat makanannya sendiri di kloroplas.",
  "Dengan bantuan cahaya, air dan karbon dioksida diubah menjadi glukosa.",
  "Glukosa yang belum terpakai disimpan sebagai pati.",
  "Oksigen yang kita hirup adalah hasil sampingannya.",
];

const step = (index: number) => ({ "--i": index }) as CSSProperties;

/** Bacaan ditahan di layar selama digulir: bagian pentingnya ditandai, sisanya meredup, lalu menjadi ringkasan. */
export function Story() {
  return (
    <section aria-labelledby="cerita" className="cerita border-t border-line">
      <div className="cerita-panggung py-12 lg:py-16">
        <h2 id="cerita" className="text-2xl font-bold text-balance text-strong sm:text-3xl">
          Yang penting ditandai, sisanya dilewati
        </h2>
        <div className="cerita-isi mt-6 grid gap-10 lg:mt-8">
          <div className="cerita-naskah">
            <p className="text-sm font-semibold text-muted">Contoh bacaan kuliah</p>
            <p className="mt-3 max-w-4xl text-[clamp(16px,min(5.2vw,2.9svh),22px)] leading-[1.6] text-ink sm:text-[min(3.4vw,3.4svh)] lg:text-[min(32px,4.1svh)]">
              {TEXT.split("*").map((part, index) =>
                index % 2 ? (
                  <strong key={index} className="cerita-sorot font-semibold text-strong" style={step((index - 1) / 2)}>
                    {part}
                  </strong>
                ) : (
                  <span key={index} className="cerita-biasa">
                    {part}
                  </span>
                ),
              )}
            </p>
          </div>
          <div className="cerita-hasil akun-timbul w-full max-w-2xl rounded-[28px] p-6 sm:p-9">
            <h3 className="text-xl font-bold text-strong sm:text-2xl">Fotosintesis</h3>
            <ul className="mt-4 space-y-3 sm:text-lg">
              {POINTS.map((point, index) => (
                <li key={point} className="cerita-poin flex gap-3" style={step(index)}>
                  <span aria-hidden="true" className="mt-[0.6em] size-1.5 shrink-0 rounded-full bg-strong" />
                  {point}
                </li>
              ))}
            </ul>
          </div>
        </div>
      </div>
    </section>
  );
}
