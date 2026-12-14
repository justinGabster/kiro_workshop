"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getUser } from "@/lib/auth";
import { BUCKETS } from "@/lib/media";
import { createClient } from "@/lib/supabase/server";
import { DELETE_PHRASE, displayName, firstIssue, password } from "@/lib/validation";

export type SettingsState = { error?: string; message?: string };

function text(formData: FormData, key: string) {
  const value = formData.get(key);
  return typeof value === "string" ? value : "";
}

export async function updateDisplayName(_: SettingsState, formData: FormData): Promise<SettingsState> {
  const user = await getUser();
  if (!user) return { error: "You're logged out. Log in again." };
  const parsed = displayName.safeParse(text(formData, "displayName"));
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  const supabase = await createClient();
  const { error } = await supabase.from("profiles").update({ display_name: parsed.data }).eq("id", user.id);
  if (error) return { error: "Couldn't save your name. Try again." };
  return { message: "Name saved." };
}

export async function changePassword(_: SettingsState, formData: FormData): Promise<SettingsState> {
  const user = await getUser();
  if (!user?.email) return { error: "You're logged out. Log in again." };
  const parsed = z
    .object({ current: z.string().min(1, "Enter your current password.").max(72), next: password })
    .safeParse({ current: text(formData, "current"), next: text(formData, "next") });
  if (!parsed.success) return { error: firstIssue(parsed.error) };
  if (parsed.data.next !== text(formData, "confirm")) return { error: "The two new passwords don't match." };

  const supabase = await createClient();
  // Check the current password before changing it, so an open laptop isn't enough.
  const { error: checkError } = await supabase.auth.signInWithPassword({ email: user.email, password: parsed.data.current });
  if (checkError) return { error: "Your current password isn't right." };
  const { error } = await supabase.auth.updateUser({ password: parsed.data.next });
  if (error) {
    return {
      error:
        error.code === "same_password"
          ? "The new password is the same as the old one."
          : error.code === "weak_password"
            ? "Pick a stronger password: mix letters, numbers and symbols."
            : "Couldn't change your password. Try again.",
    };
  }
  return { message: "Password changed." };
}

async function removeAllFiles(supabase: Awaited<ReturnType<typeof createClient>>, bucket: string, userId: string) {
  // Folders are {user}/{entry}/file: list the entry folders, then each folder's files.
  const { data: folders, error } = await supabase.storage.from(bucket).list(userId, { limit: 1000 });
  if (error) return false;
  for (const folder of folders ?? []) {
    const prefix = folder.id ? null : `${userId}/${folder.name}`;
    const paths = prefix
      ? ((await supabase.storage.from(bucket).list(prefix, { limit: 1000 })).data ?? [])
          .filter((f) => f.id)
          .map((f) => `${prefix}/${f.name}`)
      : [`${userId}/${folder.name}`];
    if (paths.length) {
      const { error: removeError } = await supabase.storage.from(bucket).remove(paths);
      if (removeError) return false;
    }
  }
  return true;
}

export async function deleteAccount(_: SettingsState, formData: FormData): Promise<SettingsState> {
  const user = await getUser();
  if (!user) return { error: "You're logged out. Log in again." };
  if (text(formData, "confirm").trim().toLowerCase() !== DELETE_PHRASE) {
    return { error: `Type "${DELETE_PHRASE}" exactly to confirm.` };
  }

  const supabase = await createClient();
  // Files first: Storage objects can't be removed from SQL.
  const imagesGone = await removeAllFiles(supabase, BUCKETS.image, user.id);
  const audioGone = await removeAllFiles(supabase, BUCKETS.audio, user.id);
  if (!imagesGone || !audioGone) return { error: "Couldn't delete your files. Nothing else was deleted; try again." };

  // Deletes the auth user; entries, media rows and the profile go with it.
  const { error } = await supabase.rpc("delete_my_account");
  if (error) return { error: "Your files are deleted, but the account couldn't be. Try again." };

  await supabase.auth.signOut();
  redirect("/login?notice=deleted");
}
