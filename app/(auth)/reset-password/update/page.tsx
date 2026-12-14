import type { Metadata } from "next";
import { UpdatePasswordForm } from "@/components/auth/ResetForms";
import { requireUser } from "@/lib/auth";

export const metadata: Metadata = { title: "Pick a new password" };

// Reached from the reset email, which signs the user in before landing here.
export default async function UpdatePasswordPage() {
  await requireUser();
  return <UpdatePasswordForm />;
}
