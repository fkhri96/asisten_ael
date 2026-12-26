"use client";

import { useEffect } from "react";
import { AelMark } from "@/components/icons";
import { Button } from "@/components/ui";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);

  return (
    <main className="mx-auto flex min-h-dvh max-w-md flex-col justify-center px-6 py-12">
      <AelMark size={40} />
      <h1 className="mt-6 text-[28px] leading-tight font-bold text-strong">Halaman ini gagal dimuat</h1>
      <p className="mt-2">Riwayatmu tetap tersimpan. Muat ulang bagian ini, atau tunggu sebentar lalu coba lagi.</p>
      <div className="mt-5">
        <Button variant="primary" onClick={() => retry()}>
          Muat ulang
        </Button>
      </div>
    </main>
  );
}
