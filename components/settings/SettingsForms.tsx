"use client";

import { useActionState, useState } from "react";
import { changePassword, deleteAccount, updateDisplayName, type SettingsState } from "@/app/settings/actions";
import { Field, FormMessage } from "@/components/auth/Field";
import { SubmitButton } from "@/components/SubmitButton";

export function NameForm({ displayName }: { displayName: string }) {
  const [state, action] = useActionState<SettingsState, FormData>(updateDisplayName, {});
  return (
    <form action={action} className="space-y-4">
      <FormMessage error={state.error} message={state.message} />
      <Field label="Display name" name="displayName" defaultValue={displayName} maxLength={80} autoComplete="name" />
      <SubmitButton pendingLabel="Saving…" className="btn btn-primary">
        Save name
      </SubmitButton>
    </form>
  );
}

export function PasswordForm() {
  const [state, action] = useActionState<SettingsState, FormData>(changePassword, {});
  return (
    <form action={action} className="space-y-4">
      <FormMessage error={state.error} message={state.message} />
      <Field label="Current password" name="current" type="password" autoComplete="current-password" required />
      <Field label="New password" name="next" type="password" autoComplete="new-password" minLength={8} maxLength={72} required hint="At least 8 characters." />
      <Field label="New password again" name="confirm" type="password" autoComplete="new-password" minLength={8} maxLength={72} required />
      <SubmitButton pendingLabel="Changing…" className="btn btn-primary">
        Change password
      </SubmitButton>
    </form>
  );
}

export function DeleteAccountForm({ phrase }: { phrase: string }) {
  const [state, action] = useActionState<SettingsState, FormData>(deleteAccount, {});
  const [typed, setTyped] = useState("");
  const ready = typed.trim().toLowerCase() === phrase;
  return (
    <form action={action} className="space-y-4">
      <p>
        This deletes every entry, photo and voice memo, then the account itself. It can&apos;t be undone. Type{" "}
        <strong className="meta bg-white px-1 border-2 border-ink">{phrase}</strong> to confirm.
      </p>
      <FormMessage error={state.error} />
      <Field label="Confirmation" name="confirm" autoComplete="off" value={typed} onChange={(e) => setTyped(e.target.value)} />
      <button type="submit" className="btn btn-danger" disabled={!ready} aria-disabled={!ready}>
        Delete my account and journal
      </button>
    </form>
  );
}
