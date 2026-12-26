"use client";

import { applyTheme, useStored } from "@/lib/storage-state";
import { Icon } from "./icons";

export function ThemeToggle({ className = "" }: { className?: string }) {
  const [, setTheme] = useStored("theme", "dark");
  return (
    <button
      type="button"
      aria-label="Ganti tema gelap atau terang"
      title="Ganti tema gelap atau terang"
      onClick={() => {
        const next = document.documentElement.dataset.theme === "light" ? "dark" : "light";
        setTheme(next);
        applyTheme(next);
      }}
      className={`akun-timbul flex size-12 shrink-0 items-center justify-center rounded-2xl text-strong ${className}`}
    >
      <span className="hanya-gelap">
        <Icon name="moon" />
      </span>
      <span className="hanya-terang">
        <Icon name="sun" />
      </span>
    </button>
  );
}
