"use client";

import { useSyncExternalStore } from "react";

const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** Preferensi tampilan di localStorage, sinkron antar komponen dan antar tab. */
export function useStored(key: string, fallback: string): [string, (value: string) => void] {
  const name = `ael.${key}`;
  const value = useSyncExternalStore(
    subscribe,
    () => localStorage.getItem(name) ?? fallback,
    () => fallback,
  );
  return [
    value,
    (next) => {
      localStorage.setItem(name, next);
      listeners.forEach((listener) => listener());
    },
  ];
}

export function applyTheme(theme: string) {
  const light = theme === "light" || (theme === "system" && matchMedia("(prefers-color-scheme: light)").matches);
  if (light) document.documentElement.dataset.theme = "light";
  else delete document.documentElement.dataset.theme;
}
