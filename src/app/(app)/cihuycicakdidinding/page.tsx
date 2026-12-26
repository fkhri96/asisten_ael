import type { Metadata } from "next";
import { View } from "./view";

export const metadata: Metadata = { title: "Panel admin", robots: { index: false } };

/** proxy.ts menampilkan halaman 404 untuk selain admin, dan /api/admin memeriksa ulang setiap permintaan. */
export default function Page() {
  return <View />;
}
