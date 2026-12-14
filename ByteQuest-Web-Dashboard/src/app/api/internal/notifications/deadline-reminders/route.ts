import { timingSafeEqual } from "node:crypto";
import { NextResponse } from "next/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";
import type { Json } from "@/types/database.generated";

export const runtime = "nodejs";
export const maxDuration = 60;

const WINDOW_HOURS = 24;

function authorized(request: Request) {
  const expected = process.env.CRON_SECRET;
  const supplied = Buffer.from(request.headers.get("authorization") ?? "");
  const token = Buffer.from(`Bearer ${expected ?? ""}`);
  return Boolean(expected) && supplied.length === token.length && timingSafeEqual(token, supplied);
}

type Reminder = {
  user_id: string;
  title: string;
  message: string;
  type: "system";
  event_key: string;
  metadata: Json;
};

function dueText(iso: string) {
  return new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Manila" }).format(new Date(iso));
}

/**
 * Scheduled (Vercel Cron) deadline reminders: every learner with a published homework
 * or active quiz due within 24 hours and nothing submitted yet gets one in-app
 * notification per activity. event_key keeps it idempotent across runs.
 */
export async function GET(request: Request) {
  if (!authorized(request)) return NextResponse.json({ error: "Not authorized." }, { status: 401 });
  const admin = createAdminSupabaseClient(30_000);
  const now = new Date();
  const until = new Date(now.getTime() + WINDOW_HOURS * 3_600_000);
  const reminders: Reminder[] = [];

  try {
    const [{ data: homework }, { data: quizzes }] = await Promise.all([
      admin.from("homework_assignments").select("id,class_id,title,deadline_at")
        .eq("status", "published").gt("deadline_at", now.toISOString()).lte("deadline_at", until.toISOString()),
      admin.from("quiz_assignments").select("id,class_id,due_at,quiz_versions(quizzes(title))")
        .eq("status", "active").gt("due_at", now.toISOString()).lte("due_at", until.toISOString()),
    ]);
    const classIds = [...new Set([...(homework ?? []), ...(quizzes ?? [])].map((row) => row.class_id))];
    if (!classIds.length) return NextResponse.json({ reminders: 0 }, { headers: { "Cache-Control": "no-store" } });

    const { data: members } = await admin.from("class_memberships").select("class_id,learner_id")
      .in("class_id", classIds).eq("status", "active");
    const learnersByClass = new Map<string, string[]>();
    for (const member of members ?? []) {
      learnersByClass.set(member.class_id, [...(learnersByClass.get(member.class_id) ?? []), member.learner_id]);
    }

    for (const item of homework ?? []) {
      if (!item.deadline_at) continue;
      const { data: submitted } = await admin.from("homework_submissions").select("learner_id").eq("assignment_id", item.id);
      const done = new Set((submitted ?? []).map((row) => row.learner_id));
      for (const learner of learnersByClass.get(item.class_id) ?? []) {
        if (done.has(learner)) continue;
        reminders.push({
          user_id: learner, type: "system", event_key: `homework.due_soon:${item.id}`,
          title: "Homework due soon",
          message: `${item.title} is due ${dueText(item.deadline_at)}. Submit it before the deadline.`,
          metadata: { event_type: "homework.due_soon", activity_type: "homework", activity_id: item.id, class_id: item.class_id, deadline_at: item.deadline_at },
        });
      }
    }

    for (const item of quizzes ?? []) {
      if (!item.due_at) continue;
      const version = item.quiz_versions as unknown as { quizzes?: { title?: string } | null } | null;
      const title = version?.quizzes?.title ?? "Your quiz";
      const { data: attempts } = await admin.from("quiz_attempts").select("learner_id,status").eq("quiz_assignment_id", item.id);
      const done = new Set((attempts ?? []).filter((row) => row.status !== "in_progress").map((row) => row.learner_id));
      for (const learner of learnersByClass.get(item.class_id) ?? []) {
        if (done.has(learner)) continue;
        reminders.push({
          user_id: learner, type: "system", event_key: `quiz.due_soon:${item.id}`,
          title: "Quiz closes soon",
          message: `${title} closes ${dueText(item.due_at)}. Finish it before the deadline.`,
          metadata: { event_type: "quiz.due_soon", activity_type: "quiz", activity_id: item.id, class_id: item.class_id, deadline_at: item.due_at },
        });
      }
    }

    // The (user_id, event_key) unique index is partial, so skip already-sent keys first.
    const keys = [...new Set(reminders.map((row) => row.event_key))];
    const sent = new Set<string>();
    for (let i = 0; i < keys.length; i += 100) {
      const { data } = await admin.from("notifications").select("user_id,event_key").in("event_key", keys.slice(i, i + 100));
      for (const row of data ?? []) sent.add(`${row.user_id}|${row.event_key}`);
    }
    const fresh = reminders.filter((row) => !sent.has(`${row.user_id}|${row.event_key}`));
    let delivered = 0;
    for (let i = 0; i < fresh.length; i += 500) {
      const { data, error } = await admin.from("notifications").insert(fresh.slice(i, i + 500)).select("id");
      if (error) throw error;
      delivered += data?.length ?? 0;
    }
    return NextResponse.json({ candidates: reminders.length, delivered }, { headers: { "Cache-Control": "no-store" } });
  } catch {
    return NextResponse.json({ error: "Reminders could not be delivered; the next run retries safely." }, { status: 503 });
  }
}
