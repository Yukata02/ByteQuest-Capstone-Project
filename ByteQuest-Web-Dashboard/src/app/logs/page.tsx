import Link from "next/link";
import { Activity, Clock3, Filter, Search, ShieldCheck, TriangleAlert, XCircle } from "lucide-react";
import { DashboardLayout } from "@/components/layout/dashboard-layout";
import { MetricStrip } from "@/components/dashboard/MetricStrip";
import { PageHeader } from "@/components/dashboard/PageHeader";
import { Badge } from "@/components/ui/badge";
import { requireStaffProfile } from "@/lib/auth/server";
import { createAdminSupabaseClient } from "@/lib/supabase/admin";

export const dynamic = "force-dynamic";

const PAGE_SIZE = 50;

/** Action-prefix categories shown in the filter. */
const CATEGORIES: Record<string, { label: string; prefixes: string[] }> = {
  auth: { label: "Sign-in, sign-out & passwords", prefixes: ["auth."] },
  account: { label: "Accounts & roles", prefixes: ["account.", "profile."] },
  class: { label: "Classes & rosters", prefixes: ["class.", "class_membership.", "class_roster"] },
  quiz: { label: "Quizzes", prefixes: ["quiz.", "quiz_attempt.", "quiz_result."] },
  homework: { label: "Homework", prefixes: ["homework."] },
  mission: { label: "Missions & evaluations", prefixes: ["attempt.", "assignment.", "result."] },
  content: { label: "Curriculum & resources", prefixes: ["curriculum.", "resource.", "learning_resource.", "tesda_source."] },
};

type SearchParams = Record<string, string | string[] | undefined>;

function one(params: SearchParams, key: string) {
  const value = params[key];
  return (Array.isArray(value) ? value[0] : value)?.trim() ?? "";
}

/** Strips characters that would change a PostgREST filter expression. */
function safeTerm(value: string) {
  return value.replace(/[%*,()\\"'.:]/g, " ").replace(/\s+/g, " ").trim().slice(0, 80);
}

function validDate(value: string) {
  return /^\d{4}-\d{2}-\d{2}$/.test(value) ? value : "";
}

export default async function LogsPage({ searchParams }: { searchParams: Promise<SearchParams> }) {
  await requireStaffProfile(["admin"]);
  const params = await searchParams;
  const q = safeTerm(one(params, "q"));
  const category = CATEGORIES[one(params, "category")] ? one(params, "category") : "";
  const role = ["admin", "instructor", "learner", "service"].includes(one(params, "role")) ? one(params, "role") : "";
  const outcome = ["success", "denied", "failed"].includes(one(params, "outcome")) ? one(params, "outcome") : "";
  const from = validDate(one(params, "from"));
  const to = validDate(one(params, "to"));
  const page = Math.max(1, Math.min(200, Number.parseInt(one(params, "page") || "1", 10) || 1));

  const supabase = createAdminSupabaseClient();

  let matchingActorIds: string[] = [];
  if (q) {
    const { data } = await supabase
      .from("profiles")
      .select("user_id")
      .or(`full_name.ilike.%${q}%,email.ilike.%${q}%`)
      .limit(100);
    matchingActorIds = (data ?? []).map((row) => row.user_id);
  }

  let query = supabase
    .from("audit_events")
    .select("id,actor_id,actor_role,action,target_type,target_id,reason,metadata,outcome,created_at", { count: "exact" })
    .order("created_at", { ascending: false })
    .range((page - 1) * PAGE_SIZE, page * PAGE_SIZE - 1);
  if (q) {
    const clauses = [`action.ilike.%${q}%`, `target_type.ilike.%${q}%`, `reason.ilike.%${q}%`];
    if (matchingActorIds.length) clauses.push(`actor_id.in.(${matchingActorIds.join(",")})`);
    query = query.or(clauses.join(","));
  }
  if (category) {
    query = query.or(CATEGORIES[category].prefixes.map((prefix) => `action.like.${prefix}*`).join(","));
  }
  if (role === "service") query = query.is("actor_role", null);
  else if (role) query = query.eq("actor_role", role as "admin" | "instructor" | "learner");
  if (outcome) query = query.eq("outcome", outcome);
  if (from) query = query.gte("created_at", `${from}T00:00:00+08:00`);
  if (to) query = query.lte("created_at", `${to}T23:59:59.999+08:00`);

  const { data: events, count } = await query;
  const rows = events ?? [];
  const total = count ?? rows.length;
  const failures = rows.filter((event) => event.outcome !== "success").length;
  const securityEvents = rows.filter((event) => /auth|role|access|security|account/i.test(event.action)).length;
  const actorCount = new Set(rows.map((event) => event.actor_id).filter(Boolean)).size;
  const actorIds = [...new Set(rows.flatMap((row) => (row.actor_id ? [row.actor_id] : [])))];
  const { data: actorRows } = actorIds.length
    ? await supabase.from("profiles").select("user_id,full_name,email").in("user_id", actorIds)
    : { data: [] };
  const actorById = new Map((actorRows ?? []).map((actor) => [actor.user_id, actor]));
  const filtered = Boolean(q || category || role || outcome || from || to);
  const pages = Math.max(1, Math.ceil(total / PAGE_SIZE));
  const pageHref = (target: number) => {
    const next = new URLSearchParams();
    for (const [key, value] of Object.entries({ q, category, role, outcome, from, to })) if (value) next.set(key, value);
    if (target > 1) next.set("page", String(target));
    const text = next.toString();
    return text ? `/logs?${text}` : "/logs";
  };
  const fieldClass = "h-10 rounded-lg border border-input bg-background px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring";

  return (
    <DashboardLayout>
      <div className="mx-auto max-w-7xl space-y-7">
        <PageHeader title="Activity logs" description="Search and filter every sign-in, sign-out, account change, and learning workflow event. Actor identities come from verified sessions, never from the client." />
        <MetricStrip ariaLabel="Audit log metrics" metrics={[
          { label: filtered ? "Matching events" : "Total events", value: total, helper: `Showing ${rows.length} on this page`, icon: Activity, featured: true },
          { label: "Security-relevant", value: securityEvents, helper: "Auth, role, access, or account actions on this page", icon: ShieldCheck, tone: "neutral" },
          { label: "Non-success outcomes", value: failures, helper: "Denied or failed events on this page", icon: XCircle, tone: failures ? "attention" : "positive", href: "/admin/security", linkLabel: "Review security outcomes" },
          { label: "Distinct actors", value: actorCount, helper: "Actor identities on this page", icon: TriangleAlert, tone: "neutral" },
        ]} />

        <form method="get" action="/logs" className="grid gap-3 rounded-xl border border-border bg-card p-4 md:grid-cols-2 lg:grid-cols-[minmax(0,1.6fr)_repeat(3,minmax(0,1fr))_auto_auto_auto]" aria-label="Filter activity logs">
          <label className="relative flex items-center">
            <span className="sr-only">Search</span>
            <Search className="pointer-events-none absolute left-3 h-4 w-4 text-muted-foreground" aria-hidden="true" />
            <input name="q" defaultValue={q} placeholder="Search action, user name or email, reason" className={`${fieldClass} w-full pl-9`} />
          </label>
          <label><span className="sr-only">Category</span>
            <select name="category" defaultValue={category} className={`${fieldClass} w-full`}>
              <option value="">All categories</option>
              {Object.entries(CATEGORIES).map(([value, item]) => <option key={value} value={value}>{item.label}</option>)}
            </select>
          </label>
          <label><span className="sr-only">Role</span>
            <select name="role" defaultValue={role} className={`${fieldClass} w-full`}>
              <option value="">All roles</option>
              <option value="admin">Administrator</option>
              <option value="instructor">Instructor</option>
              <option value="learner">Learner</option>
              <option value="service">System / service</option>
            </select>
          </label>
          <label><span className="sr-only">Outcome</span>
            <select name="outcome" defaultValue={outcome} className={`${fieldClass} w-full`}>
              <option value="">All outcomes</option>
              <option value="success">Success</option>
              <option value="denied">Denied</option>
              <option value="failed">Failed</option>
            </select>
          </label>
          <label className="flex items-center gap-2 text-xs text-muted-foreground">From<input type="date" name="from" defaultValue={from} className={fieldClass} /></label>
          <label className="flex items-center gap-2 text-xs text-muted-foreground">To<input type="date" name="to" defaultValue={to} className={fieldClass} /></label>
          <div className="flex gap-2">
            <button type="submit" className="inline-flex h-10 cursor-pointer items-center gap-2 rounded-lg bg-primary px-4 text-sm font-semibold text-primary-foreground hover:bg-primary/90"><Filter className="h-4 w-4" aria-hidden="true" />Apply</button>
            {filtered ? <Link href="/logs" className="inline-flex h-10 items-center rounded-lg border border-border px-3 text-sm hover:bg-muted">Clear</Link> : null}
          </div>
        </form>

        <section className="overflow-hidden rounded-xl border border-border bg-card">
          {rows.length ? <div className="divide-y divide-border">{rows.map((event) => { const actor = event.actor_id ? actorById.get(event.actor_id) : null; return <article key={event.id} className="grid gap-3 px-5 py-4 lg:grid-cols-[minmax(0,1fr)_minmax(0,0.8fr)_auto] lg:items-start"><div className="min-w-0 [overflow-wrap:anywhere]"><div className="flex flex-wrap items-center gap-2"><ShieldCheck className="h-4 w-4 text-primary" aria-hidden="true" /><p className="text-sm font-medium">{event.action}</p><Badge variant={event.outcome === "success" ? "secondary" : "destructive"}>{event.outcome}</Badge></div><p className="mt-1 text-xs text-muted-foreground">{event.target_type}{event.target_id ? ` · ${event.target_id}` : ""}</p>{event.reason ? <p className="mt-2 text-sm text-muted-foreground">Reason: {event.reason}</p> : null}</div><div className="min-w-0 [overflow-wrap:anywhere]"><p className="text-sm">{actor?.full_name ?? "Trusted service"}</p><p className="mt-0.5 text-xs text-muted-foreground">{event.actor_role ?? "service_role"}{actor?.email ? ` · ${actor.email}` : ""}</p></div><time className="flex items-center gap-2 whitespace-nowrap text-xs text-muted-foreground"><Clock3 className="h-3.5 w-3.5" aria-hidden="true" />{new Intl.DateTimeFormat("en-PH", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Manila" }).format(new Date(event.created_at))}</time></article>; })}</div> : <p className="px-5 py-14 text-center text-sm text-muted-foreground">{filtered ? "No event matches these filters." : "No authoritative audit event has been recorded."}</p>}
        </section>

        {pages > 1 ? (
          <nav className="flex items-center justify-between text-sm" aria-label="Activity log pages">
            {page > 1 ? <Link href={pageHref(page - 1)} className="rounded-lg border border-border px-3 py-2 hover:bg-muted">Newer</Link> : <span />}
            <span className="text-muted-foreground">Page {page} of {pages}</span>
            {page < pages ? <Link href={pageHref(page + 1)} className="rounded-lg border border-border px-3 py-2 hover:bg-muted">Older</Link> : <span />}
          </nav>
        ) : null}
      </div>
    </DashboardLayout>
  );
}
