"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell, CheckCheck, Circle, CircleDot, Trash2 } from "lucide-react";
import { toast } from "sonner";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { useAuth } from "@/hooks/use-auth";
import { createClient } from "@/lib/supabase/client";
import type { Database } from "@/types/database.generated";

type NotificationRow = Pick<
  Database["public"]["Tables"]["notifications"]["Row"],
  "id" | "title" | "message" | "is_read" | "created_at" | "metadata"
>;

const PAGE_SIZE = 30;

function relativeTime(iso: string) {
  const seconds = Math.max(0, Math.round((Date.now() - new Date(iso).getTime()) / 1000));
  if (seconds < 60) return "just now";
  const minutes = Math.round(seconds / 60);
  if (minutes < 60) return `${minutes} min ago`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours} h ago`;
  const days = Math.round(hours / 24);
  if (days < 7) return `${days} d ago`;
  return new Date(iso).toLocaleDateString();
}

function linkFor(row: NotificationRow) {
  const metadata = row.metadata as Record<string, unknown> | null;
  const href = metadata && typeof metadata.href === "string" ? metadata.href : null;
  return href && href.startsWith("/") && !href.startsWith("//") ? href : null;
}

/**
 * Real-time staff notifications. Rows are delivered by database triggers on
 * trusted audit events; RLS limits every query and change feed to the signed-in user.
 */
export function NotificationBell() {
  const { user } = useAuth();
  const router = useRouter();
  const supabase = useMemo(() => createClient(), []);
  const [rows, setRows] = useState<NotificationRow[]>([]);
  const [open, setOpen] = useState(false);
  const [filter, setFilter] = useState<"all" | "unread">("all");
  const unread = rows.filter((row) => !row.is_read).length;

  const load = useCallback(async () => {
    if (!user?.userId) return;
    const { data, error } = await supabase
      .from("notifications")
      .select("id,title,message,is_read,created_at,metadata")
      .eq("user_id", user.userId)
      .order("created_at", { ascending: false })
      .limit(PAGE_SIZE);
    if (!error && data) setRows(data);
  }, [supabase, user?.userId]);

  useEffect(() => {
    if (!user?.userId) return;
    void load();
    let channel: ReturnType<typeof supabase.channel> | null = null;
    let cancelled = false;
    void supabase.auth.getSession().then(({ data }) => {
      if (cancelled || !data.session) return;
      supabase.realtime.setAuth(data.session.access_token);
      channel = supabase
        .channel(`staff-notifications:${user.userId}`)
        .on(
          "postgres_changes",
          { event: "INSERT", schema: "public", table: "notifications", filter: `user_id=eq.${user.userId}` },
          (payload) => {
            const row = payload.new as NotificationRow;
            setRows((current) => [row, ...current.filter((item) => item.id !== row.id)].slice(0, PAGE_SIZE));
            toast(row.title, { description: row.message });
          },
        )
        .on(
          "postgres_changes",
          { event: "UPDATE", schema: "public", table: "notifications", filter: `user_id=eq.${user.userId}` },
          (payload) => {
            const row = payload.new as NotificationRow;
            setRows((current) => current.map((item) => (item.id === row.id ? { ...item, ...row } : item)));
          },
        )
        .on(
          "postgres_changes",
          { event: "DELETE", schema: "public", table: "notifications", filter: `user_id=eq.${user.userId}` },
          (payload) => {
            const id = (payload.old as { id?: string }).id;
            if (id) setRows((current) => current.filter((item) => item.id !== id));
          },
        )
        .subscribe();
    });
    return () => {
      cancelled = true;
      if (channel) void supabase.removeChannel(channel);
    };
  }, [load, supabase, user?.userId]);

  const setRead = async (ids: string[], isRead: boolean) => {
    if (!ids.length) return;
    setRows((current) => current.map((row) => (ids.includes(row.id) ? { ...row, is_read: isRead } : row)));
    const { error } = await supabase.from("notifications").update({ is_read: isRead }).in("id", ids);
    if (error) {
      toast.error("Notification status could not be saved.");
      void load();
    }
  };

  const remove = async (id: string) => {
    setRows((current) => current.filter((row) => row.id !== id));
    const { error } = await supabase.from("notifications").delete().eq("id", id);
    if (error) {
      toast.error("Notification could not be removed.");
      void load();
    }
  };

  const openRow = (row: NotificationRow) => {
    if (!row.is_read) void setRead([row.id], true);
    const href = linkFor(row);
    if (href) {
      setOpen(false);
      router.push(href);
    }
  };

  const visible = filter === "unread" ? rows.filter((row) => !row.is_read) : rows;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <button
          type="button"
          className="relative flex h-10 w-10 shrink-0 cursor-pointer items-center justify-center rounded-xl border border-border/80 bg-card text-muted-foreground shadow-xs transition-colors hover:text-primary focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
          aria-label={unread ? `Notifications, ${unread} unread` : "Notifications"}
        >
          <Bell className="h-4 w-4" aria-hidden="true" />
          {unread > 0 ? (
            <span className="absolute -right-1 -top-1 min-w-5 rounded-full bg-destructive px-1.5 text-center text-[10px] font-bold leading-5 text-white">
              {unread > 99 ? "99+" : unread}
            </span>
          ) : null}
        </button>
      </PopoverTrigger>
      <PopoverContent align="end" className="w-[min(92vw,380px)] p-0">
        <div className="flex items-center justify-between gap-2 border-b border-border px-4 py-3">
          <div>
            <p className="text-sm font-semibold">Notifications</p>
            <p className="text-[11px] text-muted-foreground">{unread} unread · updates live</p>
          </div>
          <button
            type="button"
            onClick={() => void setRead(rows.filter((row) => !row.is_read).map((row) => row.id), true)}
            disabled={!unread}
            className="flex cursor-pointer items-center gap-1 rounded-lg px-2 py-1 text-[12px] font-medium text-primary hover:bg-primary/10 disabled:cursor-default disabled:opacity-40"
          >
            <CheckCheck className="h-3.5 w-3.5" aria-hidden="true" /> Mark all read
          </button>
        </div>
        <div className="flex gap-1 px-3 pt-2" role="tablist" aria-label="Notification filter">
          {(["all", "unread"] as const).map((value) => (
            <button
              key={value}
              type="button"
              role="tab"
              aria-selected={filter === value}
              onClick={() => setFilter(value)}
              className={`cursor-pointer rounded-lg px-2.5 py-1 text-[12px] font-medium ${filter === value ? "bg-primary/10 text-primary" : "text-muted-foreground hover:bg-muted"}`}
            >
              {value === "all" ? "All" : "Unread"}
            </button>
          ))}
        </div>
        <ul className="max-h-[420px] overflow-y-auto p-2">
          {visible.length === 0 ? (
            <li className="px-3 py-8 text-center text-sm text-muted-foreground">
              {filter === "unread" ? "You're all caught up." : "No notifications yet."}
            </li>
          ) : (
            visible.map((row) => (
              <li key={row.id} className={`group flex gap-2 rounded-xl px-2 py-2 ${row.is_read ? "" : "bg-primary/[0.05]"}`}>
                <button
                  type="button"
                  onClick={() => void setRead([row.id], !row.is_read)}
                  className="mt-0.5 h-6 w-6 shrink-0 cursor-pointer text-primary"
                  aria-label={row.is_read ? "Mark as unread" : "Mark as read"}
                  title={row.is_read ? "Mark as unread" : "Mark as read"}
                >
                  {row.is_read ? <Circle className="h-3.5 w-3.5 text-muted-foreground" /> : <CircleDot className="h-3.5 w-3.5" />}
                </button>
                <button type="button" onClick={() => openRow(row)} className="min-w-0 flex-1 cursor-pointer text-left">
                  <p className={`text-[13px] ${row.is_read ? "font-medium text-muted-foreground" : "font-semibold text-foreground"}`}>{row.title}</p>
                  <p className="mt-0.5 line-clamp-2 text-[12px] text-muted-foreground">{row.message}</p>
                  <p className="mt-1 text-[11px] text-muted-foreground/80">{relativeTime(row.created_at)}</p>
                </button>
                <button
                  type="button"
                  onClick={() => void remove(row.id)}
                  className="h-6 w-6 shrink-0 cursor-pointer text-muted-foreground opacity-0 transition-opacity hover:text-destructive focus-visible:opacity-100 group-hover:opacity-100"
                  aria-label="Remove notification"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                </button>
              </li>
            ))
          )}
        </ul>
      </PopoverContent>
    </Popover>
  );
}
