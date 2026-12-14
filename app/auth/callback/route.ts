import type { EmailOtpType } from "@supabase/supabase-js";
import { NextResponse, type NextRequest } from "next/server";
import { safeNextPath } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";

const OTP_TYPES = new Set<EmailOtpType>(["signup", "invite", "magiclink", "recovery", "email_change", "email"]);

// Lands every auth email link: sign-up confirmation, magic link and password reset.
// Supports both the PKCE ?code= link (Supabase's default templates) and ?token_hash=&type=
// links, which also work when the email is opened in a different browser.
export async function GET(request: NextRequest) {
  const { searchParams, origin } = request.nextUrl;
  const next = safeNextPath(searchParams.get("next"));
  const fail = (reason: string) => NextResponse.redirect(new URL(`/login?error=${reason}`, origin));

  if (searchParams.get("error")) {
    return fail(searchParams.get("error_code") === "otp_expired" ? "link-expired" : "link-invalid");
  }

  const supabase = await createClient();
  const code = searchParams.get("code");
  const tokenHash = searchParams.get("token_hash");
  const type = searchParams.get("type") as EmailOtpType | null;

  if (tokenHash && type && OTP_TYPES.has(type)) {
    const { error } = await supabase.auth.verifyOtp({ type, token_hash: tokenHash });
    if (error) return fail("link-expired");
    return NextResponse.redirect(new URL(type === "recovery" ? "/reset-password/update" : next, origin));
  }

  if (code) {
    const { error } = await supabase.auth.exchangeCodeForSession(code);
    // A confirmation link opened in another browser has no PKCE verifier here. The email is
    // confirmed anyway, so the user can log in with their password.
    if (error) return fail("other-browser");
    return NextResponse.redirect(new URL(next, origin));
  }

  return fail("link-invalid");
}
