import "server-only";

import { randomInt } from "node:crypto";
import type { SupabaseClient, User } from "@supabase/supabase-js";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import { createServerSupabaseClient } from "@/lib/supabase/server";
import type { Database, Json } from "@/types/database.generated";

/** Hours a temporary password stays usable before an Admin must issue a new one. */
export const TEMP_PASSWORD_TTL_HOURS = 72;

/** Shared password policy for every self-chosen password. */
export const PASSWORD_POLICY_MESSAGE =
  "Use at least 12 characters with an uppercase letter, a lowercase letter, and a number.";

export function passwordMeetsPolicy(password: string) {
  return (
    password.length >= 12 &&
    password.length <= 128 &&
    /[A-Z]/.test(password) &&
    /[a-z]/.test(password) &&
    /\d/.test(password)
  );
}

const UPPER = "ABCDEFGHJKLMNPQRSTUVWXYZ";
const LOWER = "abcdefghijkmnopqrstuvwxyz";
const DIGIT = "23456789";
const SYMBOL = "!@#$%*?";

/** Cryptographically random temporary password: 14 characters, every class present, no look-alikes. */
export function generateTemporaryPassword(length = 14) {
  const all = UPPER + LOWER + DIGIT + SYMBOL;
  const chars = [UPPER, LOWER, DIGIT, SYMBOL].map((set) => set[randomInt(set.length)]);
  while (chars.length < length) chars.push(all[randomInt(all.length)]);
  for (let i = chars.length - 1; i > 0; i -= 1) {
    const j = randomInt(i + 1);
    [chars[i], chars[j]] = [chars[j], chars[i]];
  }
  return chars.join("");
}

export function siteUrl() {
  const configured = process.env.BYTEQUEST_SITE_URL ?? process.env.NEXT_PUBLIC_SITE_URL;
  if (configured) return configured.replace(/\/+$/, "");
  if (process.env.VERCEL_PROJECT_PRODUCTION_URL) return `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}`;
  return "http://127.0.0.1:3000";
}

/**
 * Resolves the caller from a mobile bearer token or the dashboard session cookie.
 * Never trusts a user id supplied in the body.
 */
export async function resolveRequestUser(request: Request): Promise<User | null> {
  const token = request.headers.get("authorization")?.match(/^Bearer (\S+)$/)?.[1];
  if (token) {
    const { data, error } = await createAdminSupabaseClient(10_000).auth.getUser(token);
    return error ? null : data.user;
  }
  const supabase = await createServerSupabaseClient();
  const { data, error } = await supabase.auth.getUser();
  return error ? null : data.user;
}

type AuditInput = {
  actorId: string | null;
  actorRole: Database["public"]["Enums"]["user_role"] | null;
  action: string;
  targetType: string;
  targetId?: string | null;
  outcome?: "success" | "denied" | "failed";
  reason?: string | null;
  metadata?: Record<string, Json>;
};

export async function writeAudit(admin: SupabaseClient<Database>, input: AuditInput) {
  const { error } = await admin.from("audit_events").insert({
    actor_id: input.actorId,
    actor_role: input.actorRole,
    action: input.action,
    target_type: input.targetType,
    target_id: input.targetId ?? null,
    outcome: input.outcome ?? "success",
    reason: input.reason ?? null,
    metadata: (input.metadata ?? {}) as Json,
  });
  return !error;
}

function escapeHtml(value: string) {
  return value.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c] ?? c);
}

/**
 * Sends the account credentials email through Resend's HTTPS API
 * (RESEND_API_KEY + BYTEQUEST_EMAIL_FROM). Returns false when email delivery is not
 * configured or fails, so the caller can fall back to a one-time on-screen display.
 */
export async function sendCredentialsEmail(input: {
  to: string;
  fullName: string;
  role: "learner" | "instructor";
  temporaryPassword: string;
  expiresAt: Date;
}) {
  const apiKey = process.env.RESEND_API_KEY;
  const from = process.env.BYTEQUEST_EMAIL_FROM;
  if (!apiKey || !from) return false;

  const where =
    input.role === "instructor"
      ? `the ByteQuest dashboard at <a href="${siteUrl()}/login">${siteUrl()}/login</a>`
      : "the ByteQuest mobile app";
  const expires = input.expiresAt.toUTCString();
  const html = `<!doctype html><html><body style="margin:0;background:#f5f8fd;font-family:Segoe UI,Arial,sans-serif;color:#0f172a">
<table role="presentation" width="100%" cellpadding="0" cellspacing="0"><tr><td align="center" style="padding:32px 16px">
<table role="presentation" width="560" cellpadding="0" cellspacing="0" style="max-width:560px;background:#fff;border-radius:16px;border:1px solid #dbe4f3">
<tr><td style="background:#0b63f6;color:#fff;padding:20px 28px;border-radius:16px 16px 0 0;font-size:20px;font-weight:700">ByteQuest</td></tr>
<tr><td style="padding:28px">
<h1 style="font-size:20px;margin:0 0 12px">Your ByteQuest account is ready</h1>
<p style="margin:0 0 12px">Hi ${escapeHtml(input.fullName)}, an administrator created a ${input.role} account for you. Sign in to ${where} with:</p>
<table role="presentation" cellpadding="0" cellspacing="0" style="background:#f1f5fb;border-radius:12px;width:100%;margin:8px 0 16px"><tr><td style="padding:16px">
<p style="margin:0 0 6px"><strong>Email:</strong> ${escapeHtml(input.to)}</p>
<p style="margin:0"><strong>Temporary password:</strong> <code style="font-size:16px;background:#fff;padding:2px 6px;border-radius:6px">${escapeHtml(input.temporaryPassword)}</code></p>
</td></tr></table>
<p style="margin:0 0 12px">You must choose a new password the first time you sign in. This temporary password stops working on <strong>${expires}</strong>.</p>
<p style="margin:0;color:#475569;font-size:13px">Never share your password. If you did not expect this email, contact your ByteQuest administrator.</p>
</td></tr></table></td></tr></table></body></html>`;
  const text = `Your ByteQuest ${input.role} account is ready.\nEmail: ${input.to}\nTemporary password: ${input.temporaryPassword}\nYou must choose a new password at first sign-in. The temporary password expires ${expires}.`;

  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      headers: { Authorization: `Bearer ${apiKey}`, "Content-Type": "application/json" },
      body: JSON.stringify({ from, to: [input.to], subject: "Your ByteQuest account and temporary password", html, text }),
      signal: AbortSignal.timeout(15_000),
    });
    return response.ok;
  } catch {
    return false;
  }
}
