import { NextResponse } from "next/server";
import { z } from "zod";
import {
  generateTemporaryPassword,
  sendCredentialsEmail,
  TEMP_PASSWORD_TTL_HOURS,
  writeAudit,
} from "@/lib/auth/account-security";
import { getServerProfile } from "@/lib/auth/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";

const createAccountSchema = z.object({
  fullName: z.string().trim().min(2).max(160),
  email: z.string().trim().email().max(320),
  role: z.enum(["learner", "instructor"]),
});

/**
 * Admin account provisioning. The server generates a random temporary password,
 * emails it to the new user, and flags the account so the first sign-in must set
 * a new password. The temporary password expires after TEMP_PASSWORD_TTL_HOURS.
 */
export async function POST(request: Request) {
  const actor = await getServerProfile();
  if (!actor || actor.role !== "admin" || actor.status !== "active") {
    return NextResponse.json({ error: "Administrator access is required." }, { status: 403 });
  }

  const parsed = createAccountSchema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) {
    return NextResponse.json({ error: "Provide a valid name, email, and role." }, { status: 400 });
  }

  const temporaryPassword = generateTemporaryPassword();
  const expiresAt = new Date(Date.now() + TEMP_PASSWORD_TTL_HOURS * 3_600_000);
  const admin = createAdminSupabaseClient();
  const { data, error } = await admin.auth.admin.createUser({
    email: parsed.data.email,
    password: temporaryPassword,
    // The administrator verified the address; the emailed credentials prove ownership at first sign-in.
    email_confirm: true,
    user_metadata: { full_name: parsed.data.fullName },
  });

  if (error || !data.user) {
    const authErrorMessage =
      typeof error?.message === "string" ? error.message.toLowerCase() : "";
    const message = authErrorMessage.includes("already")
      ? "An account with that email already exists."
      : "Supabase Auth could not create the account.";
    return NextResponse.json({ error: message }, { status: 400 });
  }

  const supabase = await createServerSupabaseClient();
  const { error: roleError } = await supabase.rpc("admin_change_user_role", {
    p_user_id: data.user.id,
    p_new_role: parsed.data.role,
    p_reason: `Initial ${parsed.data.role} account provisioned by Administrator`,
  });

  const { error: flagError } = roleError
    ? { error: roleError }
    : await admin
        .from("profiles")
        .update({ must_change_password: true, temp_password_expires_at: expiresAt.toISOString() })
        .eq("user_id", data.user.id);

  if (roleError || flagError) {
    await admin.auth.admin.deleteUser(data.user.id);
    return NextResponse.json(
      { error: "Account provisioning was rolled back because profile authorization failed." },
      { status: 500 },
    );
  }

  const emailed = await sendCredentialsEmail({
    to: parsed.data.email,
    fullName: parsed.data.fullName,
    role: parsed.data.role,
    temporaryPassword,
    expiresAt,
  });

  await writeAudit(admin, {
    actorId: actor.userId,
    actorRole: "admin",
    action: "account.created",
    targetType: "profile",
    targetId: data.user.id,
    reason: `Provisioned ${parsed.data.role} account with a temporary password`,
    metadata: {
      role: parsed.data.role,
      credentials_emailed: emailed,
      temp_password_expires_at: expiresAt.toISOString(),
    },
  });

  return NextResponse.json(
    {
      userId: data.user.id,
      emailed,
      expiresAt: expiresAt.toISOString(),
      // Shown once to the administrator only when email delivery is unavailable.
      temporaryPassword: emailed ? undefined : temporaryPassword,
    },
    { status: 201, headers: { "Cache-Control": "no-store" } },
  );
}
