"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { safeNextPath } from "@/lib/auth";
import { getOrigin } from "@/lib/origin";
import { createClient } from "@/lib/supabase/server";
import { displayName, email, firstIssue, password } from "@/lib/validation";

export type FormState = { error?: string; message?: string; email?: string };

function text(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function login(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = z
    .object({ email, password: z.string().min(1, "Enter your password.").max(72) })
    .safeParse({ email: text(formData, "email").trim(), password: text(formData, "password") });
  if (!parsed.success) return { error: firstIssue(parsed.error), email: text(formData, "email") };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword(parsed.data);
  if (error) {
    const unconfirmed = error.code === "email_not_confirmed";
    return {
      email: parsed.data.email,
      error: unconfirmed
        ? "Confirm your email first. The link is in the message we sent when you signed up."
        : error.status === 429
          ? "Too many tries. Wait a minute and try again."
          : "That email and password don't match.",
    };
  }
  redirect(safeNextPath(text(formData, "next")));
}

export async function signup(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = z
    .object({ displayName, email, password })
    .safeParse({
      displayName: text(formData, "displayName"),
      email: text(formData, "email").trim(),
      password: text(formData, "password"),
    });
  if (!parsed.success) return { error: firstIssue(parsed.error), email: text(formData, "email") };

  const origin = await getOrigin();
  const supabase = await createClient();
  const { data, error } = await supabase.auth.signUp({
    email: parsed.data.email,
    password: parsed.data.password,
    options: {
      emailRedirectTo: `${origin}/auth/callback?next=/journal`,
      data: parsed.data.displayName ? { display_name: parsed.data.displayName } : {},
    },
  });
  if (error) {
    return {
      email: parsed.data.email,
      error:
        error.code === "weak_password"
          ? "Pick a stronger password: mix letters, numbers and symbols."
          : error.status === 429
            ? "Too many sign-up emails right now. Try again in an hour."
            : "We couldn't create your account. Check the email address and try again.",
    };
  }
  // Email confirmation turned off in Supabase: the user is signed in already.
  if (data.session) redirect("/journal");
  return {
    email: parsed.data.email,
    message: `We sent a confirmation link to ${parsed.data.email}. Open it on this device to finish signing up.`,
  };
}

export async function sendMagicLink(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = email.safeParse(text(formData, "email").trim());
  if (!parsed.success) return { error: firstIssue(parsed.error), email: text(formData, "email") };

  const origin = await getOrigin();
  const next = safeNextPath(text(formData, "next"));
  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithOtp({
    email: parsed.data,
    options: { emailRedirectTo: `${origin}/auth/callback?next=${encodeURIComponent(next)}`, shouldCreateUser: false },
  });
  if (error?.status === 429) return { email: parsed.data, error: "Too many emails right now. Try again in a few minutes." };
  // Same reply whether or not the account exists, so the form does not reveal who has one.
  return { email: parsed.data, message: `If ${parsed.data} has an account, a login link is on its way.` };
}

export async function requestPasswordReset(_: FormState, formData: FormData): Promise<FormState> {
  const parsed = email.safeParse(text(formData, "email").trim());
  if (!parsed.success) return { error: firstIssue(parsed.error), email: text(formData, "email") };

  const origin = await getOrigin();
  const supabase = await createClient();
  const { error } = await supabase.auth.resetPasswordForEmail(parsed.data, {
    redirectTo: `${origin}/auth/callback?next=/reset-password/update`,
  });
  if (error?.status === 429) return { email: parsed.data, error: "Too many emails right now. Try again in a few minutes." };
  return { email: parsed.data, message: `If ${parsed.data} has an account, a reset link is on its way.` };
}

export async function updatePassword(_: FormState, formData: FormData): Promise<FormState> {
  const next = password.safeParse(text(formData, "password"));
  if (!next.success) return { error: firstIssue(next.error) };
  if (next.data !== text(formData, "confirm")) return { error: "The two passwords don't match." };

  const supabase = await createClient();
  const { data: claims } = await supabase.auth.getClaims();
  if (!claims?.claims?.sub) return { error: "Your reset link expired. Ask for a new one." };

  const { error } = await supabase.auth.updateUser({ password: next.data });
  if (error) {
    return {
      error:
        error.code === "same_password"
          ? "Pick a password you haven't used here before."
          : error.code === "weak_password"
            ? "Pick a stronger password: mix letters, numbers and symbols."
            : "We couldn't change your password. Try again.",
    };
  }
  redirect("/journal?notice=password");
}

export async function logout() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login?notice=signed-out");
}
