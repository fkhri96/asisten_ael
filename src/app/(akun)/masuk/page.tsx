import type { Metadata } from "next";
import { SignInForm } from "./form";

export const metadata: Metadata = { title: "Masuk" };

export default function SignInPage() {
  return <SignInForm />;
}
