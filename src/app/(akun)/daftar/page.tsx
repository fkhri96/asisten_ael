import type { Metadata } from "next";
import { SignUpForm } from "./form";

export const metadata: Metadata = { title: "Buat akun" };

export default function SignUpPage() {
  return <SignUpForm />;
}
