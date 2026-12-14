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
import type { Json } from "@/types/database.generated";

const removalSchema = z.object({
  confirmationEmail: z.string().trim().email().max(320),
  reason: z.string().trim().min(10).max(1000),
});

type RemovalBlocker = {
  schema: string;
  table: string;
  column: string;
  rows: number;
};

function readBlockers(value: Json): RemovalBlocker[] | null {
  if (!value || Array.isArray(value) || typeof value !== "object") return null;
  if (value.safe_to_remove === true && Array.isArray(value.blockers)) return [];
  if (value.safe_to_remove !== false || !Array.isArray(value.blockers)) return null;

  const blockers: RemovalBlocker[] = [];
  for (const raw of value.blockers) {
    if (!raw || Array.isArray(raw) || typeof raw !== "object") return null;
    if (
      typeof raw.schema !== "string" ||
      typeof raw.table !== "string" ||
      typeof raw.column !== "string" ||
      typeof raw.rows !== "number"
    ) {
      return null;
    }
    blockers.push({
      schema: raw.schema,
      table: raw.table,
      column: raw.column,
      rows: raw.rows,
    });
  }
  return blockers;
}

/**
 * Reissue a temporary password (e.g. the first one expired or was lost).
 * Forces a new password at the next sign-in or page load.
 */
export async function POST(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const actor = await getServerProfile();
  if (!actor || actor.role !== "admin" || actor.status !== "active") {
    return NextResponse.json({ error: "Administrator access is required." }, { status: 403 });
  }
  const { id: targetUserId } = await params;
  const body = (await request.json().catch(() => null)) as { action?: string } | null;
  if (!z.string().uuid().safeParse(targetUserId).success || body?.action !== "reissue_temporary_password") {
    return NextResponse.json({ error: "Choose a valid account action." }, { status: 400 });
  }
  if (actor.userId === targetUserId) {
    return NextResponse.json({ error: "Change your own password from your profile." }, { status: 403 });
  }

  const admin = createAdminSupabaseClient();
  const { data: target } = await admin
    .from("profiles")
    .select("user_id,full_name,email,role,status")
    .eq("user_id", targetUserId)
    .maybeSingle();
  if (!target || target.status !== "active" || (target.role !== "learner" && target.role !== "instructor")) {
    return NextResponse.json({ error: "Only active learner or instructor accounts can receive a temporary password." }, { status: 409 });
  }

  const temporaryPassword = generateTemporaryPassword();
  const expiresAt = new Date(Date.now() + TEMP_PASSWORD_TTL_HOURS * 3_600_000);
  const { error: passwordError } = await admin.auth.admin.updateUserById(targetUserId, { password: temporaryPassword });
  if (passwordError) {
    return NextResponse.json({ error: "Supabase Auth could not set the temporary password." }, { status: 502 });
  }
  await admin
    .from("profiles")
    .update({ must_change_password: true, temp_password_expires_at: expiresAt.toISOString() })
    .eq("user_id", targetUserId);
  // Existing sessions are not trusted either: the session gate (web) and the
  // mobile auth gate send any session with must_change_password to the change screen.

  const emailed = await sendCredentialsEmail({
    to: target.email,
    fullName: target.full_name || target.email,
    role: target.role,
    temporaryPassword,
    expiresAt,
  });
  await writeAudit(admin, {
    actorId: actor.userId,
    actorRole: "admin",
    action: "account.temp_password_issued",
    targetType: "profile",
    targetId: targetUserId,
    reason: "Administrator issued a new temporary password",
    metadata: { credentials_emailed: emailed, temp_password_expires_at: expiresAt.toISOString() },
  });

  return NextResponse.json(
    { emailed, expiresAt: expiresAt.toISOString(), temporaryPassword: emailed ? undefined : temporaryPassword },
    { headers: { "Cache-Control": "no-store" } },
  );
}

export async function DELETE(
  request: Request,
  { params }: { params: Promise<{ id: string }> },
) {
  const actor = await getServerProfile();
  if (!actor || actor.role !== "admin" || actor.status !== "active") {
    return NextResponse.json({ error: "Administrator access is required." }, { status: 403 });
  }

  const { id: targetUserId } = await params;
  const parsed = removalSchema.safeParse(await request.json().catch(() => null));
  if (!z.string().uuid().safeParse(targetUserId).success || !parsed.success) {
    return NextResponse.json(
      { error: "Provide a valid account, confirmation email, and removal reason." },
      { status: 400 },
    );
  }
  if (actor.userId === targetUserId) {
    return NextResponse.json({ error: "Administrators cannot remove their own account." }, { status: 403 });
  }

  const admin = createAdminSupabaseClient();
  const { data: target, error: targetError } = await admin
    .from("profiles")
    .select("id,user_id,full_name,email,role,status,created_at,deactivated_at,deactivation_reason")
    .eq("user_id", targetUserId)
    .maybeSingle();

  if (targetError || !target) {
    return NextResponse.json({ error: "The target account no longer exists." }, { status: 404 });
  }
  if (
    typeof target.email !== "string" ||
    target.email.toLowerCase() !== parsed.data.confirmationEmail.toLowerCase()
  ) {
    return NextResponse.json({ error: "The confirmation email does not match." }, { status: 400 });
  }
  if (target.status !== "deactivated") {
    return NextResponse.json(
      { error: "Deactivate the account and preserve its access history before requesting removal." },
      { status: 409 },
    );
  }

  const scoped = await createServerSupabaseClient();
  const { data: readiness, error: readinessError } = await scoped.rpc(
    "admin_account_removal_readiness",
    { p_user_id: targetUserId },
  );
  const blockers = readiness ? readBlockers(readiness) : null;
  if (readinessError || blockers === null) {
    return NextResponse.json(
      { error: "Account retention safeguards could not be verified." },
      { status: 500 },
    );
  }
  if (blockers.length > 0) {
    return NextResponse.json(
      {
        error:
          "Permanent removal is blocked because academic, instructional, or governance history must be retained. Keep this account deactivated.",
        blockers,
      },
      { status: 409 },
    );
  }

  const { error: authorizationAuditError } = await admin.from("audit_events").insert({
    actor_id: actor.userId,
    actor_role: "admin",
    action: "account.permanent_removal_authorized",
    target_type: "auth_user",
    target_id: targetUserId,
    old_value: target,
    reason: parsed.data.reason,
    outcome: "success",
    metadata: {
      retained_history_check: "NO_RESTRICT_DEPENDENCIES",
      exact_email_confirmation: true,
    },
  });
  if (authorizationAuditError) {
    return NextResponse.json(
      { error: "Permanent removal was stopped because its authorization audit could not be recorded." },
      { status: 500 },
    );
  }

  const { error: deleteError } = await admin.auth.admin.deleteUser(targetUserId, false);
  if (deleteError) {
    await admin.from("audit_events").insert({
      actor_id: actor.userId,
      actor_role: "admin",
      action: "account.permanent_removal_failed",
      target_type: "auth_user",
      target_id: targetUserId,
      old_value: target,
      reason: parsed.data.reason,
      outcome: "failed",
      metadata: { auth_error: deleteError.message },
    });
    return NextResponse.json(
      { error: "Supabase Auth rejected permanent removal; the account remains deactivated." },
      { status: 409 },
    );
  }

  const { error: auditError } = await admin.from("audit_events").insert({
    actor_id: actor.userId,
    actor_role: "admin",
    action: "account.permanently_removed",
    target_type: "auth_user",
    target_id: targetUserId,
    old_value: target,
    reason: parsed.data.reason,
    outcome: "success",
    metadata: {
      retained_history_check: "NO_RESTRICT_DEPENDENCIES",
      removed_from_supabase_auth: true,
    },
  });
  if (auditError) {
    return NextResponse.json(
      {
        error:
          "The Auth identity was removed, but the audit confirmation write failed. Escalate this event immediately.",
      },
      { status: 500 },
    );
  }

  return NextResponse.json({ removed: true });
}
