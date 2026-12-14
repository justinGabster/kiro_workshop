"use client";

import Link from "next/link";
import { useActionState } from "react";
import { signup, type FormState } from "@/app/(auth)/actions";
import { SubmitButton } from "@/components/SubmitButton";
import { Field, FormMessage } from "@/components/auth/Field";

export function SignupForm() {
  const [state, action] = useActionState<FormState, FormData>(signup, {});

  if (state.message) {
    return (
      <div className="space-y-5">
        <h1 className="font-display text-3xl uppercase">Check your email</h1>
        <FormMessage message={state.message} />
        <p>The link expires in 24 hours. If it doesn&apos;t arrive, check your spam folder.</p>
        <Link href="/login" className="btn w-full">
          Back to log in
        </Link>
      </div>
    );
  }

  return (
    <div className="space-y-5">
      <h1 className="font-display text-3xl uppercase">Start your journal</h1>
      <FormMessage error={state.error} />
      <form action={action} className="space-y-4">
        <Field label="Your name (optional)" name="displayName" autoComplete="name" maxLength={80} />
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          defaultValue={state.email}
        />
        <Field
          label="Password"
          name="password"
          type="password"
          autoComplete="new-password"
          minLength={8}
          maxLength={72}
          required
          hint="At least 8 characters."
        />
        <SubmitButton pendingLabel="Creating your account…">Create account</SubmitButton>
      </form>
      <p className="text-[0.9375rem]">
        Have an account?{" "}
        <Link href="/login" className="link">
          Log in
        </Link>
      </p>
    </div>
  );
}
