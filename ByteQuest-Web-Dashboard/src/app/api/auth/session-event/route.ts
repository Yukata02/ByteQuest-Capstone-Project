import { NextResponse } from "next/server";
import { z } from "zod";
import { resolveRequestUser, writeAudit } from "@/lib/auth/account-security";
import { activityHeaders } from "@/lib/activities/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export const runtime = "nodejs";

const schema = z.object({ event: z.enum(["login", "logout"]), client: z.enum(["web", "mobile"]).default("web") }).strict();

export async function OPTIONS(request: Request) {
  return new NextResponse(null, { status: 204, headers: activityHeaders(request) });
}

/**
 * Records sign-in and sign-out in the central audit log (activity logs page).
 * The actor always comes from the verified session or bearer token.
 */
export async function POST(request: Request) {
  const headers = activityHeaders(request);
  const parsed = schema.safeParse(await request.json().catch(() => null));
  if (!parsed.success) return NextResponse.json({ error: "Choose login or logout." }, { status: 400, headers });

  const user = await resolveRequestUser(request).catch(() => null);
  if (!user) return NextResponse.json({ error: "Sign in first." }, { status: 401, headers });

  const admin = createAdminSupabaseClient(10_000);
  const { data: profile } = await admin.from("profiles").select("role").eq("user_id", user.id).maybeSingle();
  const now = new Date().toISOString();
  if (parsed.data.event === "login") {
    await admin.from("profiles").update({ last_login_at: now, last_activity_at: now }).eq("user_id", user.id);
  }
  const ok = await writeAudit(admin, {
    actorId: user.id,
    actorRole: profile?.role ?? null,
    action: parsed.data.event === "login" ? "auth.login" : "auth.logout",
    targetType: "session",
    targetId: user.id,
    metadata: {
      client: parsed.data.client,
      user_agent: (request.headers.get("user-agent") ?? "").slice(0, 200),
    },
  });
  return NextResponse.json({ recorded: ok }, { status: ok ? 200 : 503, headers });
}
