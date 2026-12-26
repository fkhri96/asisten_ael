import type { Metadata } from "next";
import { ForgotForm } from "./form";

export const metadata: Metadata = { title: "Lupa kata sandi" };

export default function ForgotPage() {
  return <ForgotForm />;
}
