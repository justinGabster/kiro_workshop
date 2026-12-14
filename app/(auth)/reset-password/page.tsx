import type { Metadata } from "next";
import { RequestResetForm } from "@/components/auth/ResetForms";

export const metadata: Metadata = { title: "Reset your password" };

export default function ResetPasswordPage() {
  return <RequestResetForm />;
}
