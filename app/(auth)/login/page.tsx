import type { Metadata } from "next";
import { LoginForm } from "@/components/auth/LoginForm";
import { safeNextPath } from "@/lib/auth";

export const metadata: Metadata = { title: "Log in" };

const NOTICES: Record<string, string> = {
  "signed-out": "You're logged out.",
  deleted: "Your account and every entry in it are deleted.",
  "link-expired": "That email link expired or was already used. Ask for a new one below.",
  "link-invalid": "That email link didn't work. Ask for a new one below.",
  "other-browser": "Your email is confirmed. Log in with your password to open your journal.",
};

export default async function LoginPage({ searchParams }: PageProps<"/login">) {
  const params = await searchParams;
  const one = (v: string | string[] | undefined) => (Array.isArray(v) ? v[0] : v);
  const key = one(params.error) ?? one(params.notice);
  return <LoginForm next={safeNextPath(one(params.next))} notice={key ? NOTICES[key] : undefined} />;
}
