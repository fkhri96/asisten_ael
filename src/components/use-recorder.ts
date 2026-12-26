"use client";

import { useCallback, useEffect, useRef, useState } from "react";

const FORMATS = [
  { type: "audio/webm;codecs=opus", mime: "audio/webm", extension: "webm" },
  { type: "audio/mp4", mime: "audio/mp4", extension: "m4a" },
  { type: "audio/ogg;codecs=opus", mime: "audio/ogg", extension: "ogg" },
];

export type Recording = { blob: Blob; mime: string; extension: string };

/** Perekam mikrofon. `limit` dalam detik; null berarti tanpa batas durasi. */
export function useRecorder(limit: number | null) {
  const [state, setState] = useState<"idle" | "recording" | "stopped">("idle");
  const [seconds, setSeconds] = useState(0);
  const [error, setError] = useState<string | null>(null);
  const recorder = useRef<MediaRecorder | null>(null);
  const result = useRef<Promise<Recording> | null>(null);
  const timer = useRef<ReturnType<typeof setInterval> | undefined>(undefined);

  const halt = useCallback(() => {
    clearInterval(timer.current);
    if (recorder.current?.state === "recording") recorder.current.stop();
  }, []);

  useEffect(() => halt, [halt]);

  const start = useCallback(async () => {
    setError(null);
    const format = typeof MediaRecorder === "undefined" ? undefined : FORMATS.find((f) => MediaRecorder.isTypeSupported(f.type));
    if (!format || !navigator.mediaDevices) {
      setError("Browser ini tidak mendukung perekaman suara, atau halaman tidak dibuka lewat HTTPS.");
      return;
    }
    let stream: MediaStream;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
    } catch (cause) {
      setError(
        (cause as Error).name === "NotFoundError"
          ? "Mikrofon tidak ditemukan di perangkat ini."
          : "Izin mikrofon ditolak. Izinkan mikrofon di pengaturan browser, lalu coba lagi.",
      );
      return;
    }
    const chunks: Blob[] = [];
    const media = new MediaRecorder(stream, { mimeType: format.type, audioBitsPerSecond: 32_000 });
    recorder.current = media;
    result.current = new Promise((resolve) => {
      media.ondataavailable = (event) => chunks.push(event.data);
      media.onstop = () => {
        stream.getTracks().forEach((track) => track.stop());
        resolve({ blob: new Blob(chunks, { type: format.mime }), mime: format.mime, extension: format.extension });
      };
    });
    media.start(1000);
    const began = Date.now();
    setSeconds(0);
    setState("recording");
    timer.current = setInterval(() => {
      const elapsed = (Date.now() - began) / 1000;
      setSeconds(limit ? Math.min(elapsed, limit) : elapsed);
      if (limit && elapsed >= limit) {
        halt();
        setState("stopped");
      }
    }, 250);
  }, [limit, halt]);

  const finish = useCallback(async () => {
    halt();
    const recording = await result.current;
    setState("idle");
    return recording;
  }, [halt]);

  const cancel = useCallback(() => {
    halt();
    setState("idle");
  }, [halt]);

  return { state, seconds, error, start, finish, cancel, clearError: () => setError(null) };
}
