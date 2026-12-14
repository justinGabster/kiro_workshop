"use client";

import Link from "next/link";
import { useActionState } from "react";
import { requestPasswordReset, updatePassword, type FormState } from "@/app/(auth)/actions";
import { SubmitButton } from "@/components/SubmitButton";
import { Field, FormMessage } from "@/components/auth/Field";

export function RequestResetForm() {
  const [state, action] = useActionState<FormState, FormData>(requestPasswordReset, {});
  return (
    <div className="space-y-5">
      <h1 className="font-display text-3xl uppercase">Reset your password</h1>
      <p>Enter your email and we&apos;ll send you a link to pick a new password.</p>
      <FormMessage error={state.error} message={state.message} />
      <form action={action} className="space-y-4">
        <Field label="Email" name="email" type="email" autoComplete="email" inputMode="email" required defaultValue={state.email} />
        <SubmitButton pendingLabel="Sending…">Send reset link</SubmitButton>
      </form>
      <Link href="/login" className="link inline-block py-2">
        Back to log in
      </Link>
    </div>
  );
}

export function UpdatePasswordForm() {
  const [state, action] = useActionState<FormState, FormData>(updatePassword, {});
  return (
    <div className="space-y-5">
      <h1 className="font-display text-3xl uppercase">Pick a new password</h1>
      <FormMessage error={state.error} />
      <form action={action} className="space-y-4">
        <Field label="New password" name="password" type="password" autoComplete="new-password" minLength={8} maxLength={72} required hint="At least 8 characters." />
        <Field label="Type it again" name="confirm" type="password" autoComplete="new-password" minLength={8} maxLength={72} required />
        <SubmitButton pendingLabel="Saving…">Save new password</SubmitButton>
      </form>
    </div>
  );
}
