import type { Metadata } from "next";
import { Suspense } from "react";
import { SessionView } from "./view";

export const metadata: Metadata = { title: "Percakapan" };

export default function SessionPage() {
  return (
    <Suspense>
      <SessionView />
    </Suspense>
  );
}
