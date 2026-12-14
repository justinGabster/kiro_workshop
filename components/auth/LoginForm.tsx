"use client";

import Link from "next/link";
import { useActionState, useState } from "react";
import { login, sendMagicLink, type FormState } from "@/app/(auth)/actions";
import { SubmitButton } from "@/components/SubmitButton";
import { Field, FormMessage } from "@/components/auth/Field";

export function LoginForm({ next, notice }: { next: string; notice?: string }) {
  const [mode, setMode] = useState<"password" | "magic">("password");
  const [passwordState, passwordAction] = useActionState<FormState, FormData>(login, {});
  const [magicState, magicAction] = useActionState<FormState, FormData>(sendMagicLink, {});
  const state = mode === "password" ? passwordState : magicState;

  return (
    <div className="space-y-5">
      <h1 className="font-display text-3xl uppercase">Log in</h1>
      {notice && !state.error && !state.message ? <FormMessage message={notice} /> : null}
      <FormMessage error={state.error} message={state.message} />

      <form action={mode === "password" ? passwordAction : magicAction} className="space-y-4" noValidate={false}>
        <input type="hidden" name="next" value={next} />
        <Field
          label="Email"
          name="email"
          type="email"
          autoComplete="email"
          inputMode="email"
          required
          defaultValue={state.email}
        />
        {mode === "password" ? (
          <>
            <Field label="Password" name="password" type="password" autoComplete="current-password" required />
            <SubmitButton pendingLabel="Logging in…">Log in</SubmitButton>
          </>
        ) : (
          <SubmitButton pendingLabel="Sending…">Email me a login link</SubmitButton>
        )}
      </form>

      <button
        type="button"
        className="btn btn-small w-full"
        onClick={() => setMode(mode === "password" ? "magic" : "password")}
      >
        {mode === "password" ? "Use a login link instead" : "Use my password instead"}
      </button>

      <div className="flex flex-wrap justify-between gap-3 text-[0.9375rem]">
        <Link href="/signup" className="link py-2">
          Create an account
        </Link>
        <Link href="/reset-password" className="link py-2">
          Forgot your password?
        </Link>
      </div>
    </div>
  );
}
