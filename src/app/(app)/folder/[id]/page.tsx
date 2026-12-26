import type { Metadata } from "next";
import { Suspense } from "react";
import { View } from "./view";

export const metadata: Metadata = { title: "Folder" };

export default function Page() {
  return (
    <Suspense>
      <View />
    </Suspense>
  );
}
