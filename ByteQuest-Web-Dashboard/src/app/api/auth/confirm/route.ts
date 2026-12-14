import { createClient, type EmailOtpType } from "@supabase/supabase-js";
import { NextResponse } from "next/server";
import { siteUrl, writeAudit } from "@/lib/auth/account-security";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const ALLOWED: EmailOtpType[] = ["signup", "email", "invite", "email_change"];

/**
 * Target of the "Confirm your email" link (supabase/templates/confirmation.html).
 * Verifies the one-time token hash, records the verification, and shows a result page.
 * No session is kept here: learners sign in from the mobile app afterwards.
 */
export async function GET(request: Request) {
  const url = new URL(request.url);
  const tokenHash = url.searchParams.get("token_hash") ?? "";
  const type = (url.searchParams.get("type") ?? "signup") as EmailOtpType;
  const done = (status: "verified" | "invalid") =>
    NextResponse.redirect(new URL(`/auth/confirmed?status=${status}`, siteUrl()), {
      headers: { "Cache-Control": "no-store", "Referrer-Policy": "no-referrer" },
    });

  const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!supabaseUrl || !key || !/^[A-Za-z0-9_-]{16,128}$/.test(tokenHash) || !ALLOWED.includes(type)) {
    return done("invalid");
  }

  const client = createClient(supabaseUrl, key, { auth: { persistSession: false, autoRefreshToken: false } });
  const { data, error } = await client.auth.verifyOtp({ token_hash: tokenHash, type });
  if (error || !data.user) return done("invalid");

  try {
    const admin = createAdminSupabaseClient(10_000);
    const { data: profile } = await admin.from("profiles").select("role").eq("user_id", data.user.id).maybeSingle();
    await writeAudit(admin, {
      actorId: data.user.id,
      actorRole: profile?.role ?? null,
      action: "auth.email_verified",
      targetType: "profile",
      targetId: data.user.id,
      metadata: { type },
    });
  } catch {
    // Verification already succeeded; the audit row is best effort.
  }
  await client.auth.signOut().catch(() => undefined);
  return done("verified");
}
