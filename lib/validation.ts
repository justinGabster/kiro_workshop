import { z } from "zod";
import { isIsoDate } from "@/lib/dates";
import { LIMITS } from "@/lib/media";

export const uuid = z.uuid();

export const isoDate = z.string().refine(isIsoDate, "Pick a valid date.");

export const entryInput = z.object({
  title: z
    .string()
    .max(LIMITS.titleChars, `Titles can be up to ${LIMITS.titleChars} characters.`)
    .transform((value) => value.trim()),
  body: z.string().max(LIMITS.bodyChars, `Entries can be up to ${LIMITS.bodyChars.toLocaleString("en")} characters.`),
  entryDate: isoDate,
});
export type EntryInput = z.input<typeof entryInput>;

export const email = z.email("Enter a valid email address.").max(320);

export const password = z
  .string()
  .min(8, "Use at least 8 characters.")
  .max(72, "Passwords can be up to 72 characters.");

export const displayName = z
  .string()
  .trim()
  .max(80, "Names can be up to 80 characters.")
  .transform((value) => value || null);

export function firstIssue(error: z.ZodError) {
  return error.issues[0]?.message ?? "Check the form and try again.";
}

// Typed on the settings page to confirm account deletion.
export const DELETE_PHRASE = "delete my journal";

