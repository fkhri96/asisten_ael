import type { Metadata } from "next";
import { CodeSignInForm } from "./form";

export const metadata: Metadata = { title: "Masuk dengan kode email" };

export default function CodeSignInPage() {
  return <CodeSignInForm />;
}
