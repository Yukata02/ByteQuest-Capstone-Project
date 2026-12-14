import { NextResponse } from "next/server";
import { z } from "zod";
import {
  PASSWORD_POLICY_MESSAGE,
  passwordMeetsPolicy,
  resolveRequestUser,
  writeAudit,
} from "@/lib/auth/account-security";
import { activityHeaders } from "@/lib/activities/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const schema = z.object({ password: z.string().min(1).max(128) }).strict();

export async function OPTIONS(request: Request) {
  return new NextResponse(null, { status: 204, headers: activityHeaders(request) });
}

/**
 * Completes the forced first-sign-in password change for administrator-provisioned
 * accounts (web dashboard and mobile app). Only callable while the account is flagged,
 * and refused once the temporary password has expired.
 */
export async function POST(request: Request) {
  const headers = { ...activityHeaders(request), "Cache-Control": "no-store" };
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success || !passwordMeetsPolicy(parsed.data.password)) {
    return NextResponse.json({ error: PASSWORD_POLICY_MESSAGE }, { status: 400, headers });
  }

  const user = await resolveRequestUser(request).catch(() => null);
  if (!user) return NextResponse.json({ error: "Your session ended. Sign in again with the temporary password." }, { status: 401, headers });

  const admin = createAdminSupabaseClient(15_000);
  const { data: profile } = await admin
    .from("profiles")
    .select("role,status,must_change_password,temp_password_expires_at")
    .eq("user_id", user.id)
    .maybeSingle();
  if (!profile || profile.status !== "active") {
    return NextResponse.json({ error: "This account is not active." }, { status: 403, headers });
  }
  if (!profile.must_change_password) {
    return NextResponse.json({ error: "No password change is pending. Use your profile to change your password." }, { status: 409, headers });
  }
  if (profile.temp_password_expires_at && new Date(profile.temp_password_expires_at).getTime() < Date.now()) {
    await writeAudit(admin, {
      actorId: user.id, actorRole: profile.role, action: "auth.password_change_refused",
      targetType: "profile", targetId: user.id, outcome: "denied", reason: "Temporary password expired",
    });
    return NextResponse.json(
      { error: "Your temporary password has expired. Ask your administrator to issue a new one.", code: "TEMP_PASSWORD_EXPIRED" },
      { status: 410, headers },
    );
  }

  const { error } = await admin.auth.admin.updateUserById(user.id, { password: parsed.data.password });
  if (error) {
    const message = error.message.toLowerCase().includes("different")
      ? "Choose a password that is different from the temporary password."
      : "The new password was rejected. Try a stronger password.";
    return NextResponse.json({ error: message }, { status: 400, headers });
  }
  await admin
    .from("profiles")
    .update({ must_change_password: false, temp_password_expires_at: null })
    .eq("user_id", user.id);
  await writeAudit(admin, {
    actorId: user.id,
    actorRole: profile.role,
    action: "auth.password_changed",
    targetType: "profile",
    targetId: user.id,
    reason: "Replaced administrator-issued temporary password",
  });
  return NextResponse.json({ changed: true }, { headers });
}
