"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Textarea } from "@/components/ui/textarea";
import { createClient } from "@/lib/supabase/client";
import type { AccountStatus, UserRole } from "@/types/auth";
import { TemporaryPasswordNotice, type IssuedCredentials } from "./TemporaryPasswordNotice";

export function AccountActions({
  userId,
  targetEmail,
  currentRole,
  currentStatus,
}: {
  userId: string;
  targetEmail: string;
  currentRole: UserRole;
  currentStatus: AccountStatus;
}) {
  const router = useRouter();
  const [role, setRole] = useState<UserRole>(currentRole);
  const [status, setStatus] = useState<AccountStatus>(currentStatus);
  const [reason, setReason] = useState("");
  const [confirmationEmail, setConfirmationEmail] = useState("");
  const [submitting, setSubmitting] = useState<"role" | "status" | "remove" | "reissue" | null>(null);
  const [issued, setIssued] = useState<IssuedCredentials | null>(null);
  const normalizedTargetEmail =
    typeof targetEmail === "string" ? targetEmail.trim().toLowerCase() : "";
  const confirmationMatches =
    normalizedTargetEmail.length > 0 &&
    confirmationEmail.trim().toLowerCase() === normalizedTargetEmail;

  const validateReason = () => {
    if (reason.trim().length < 5) {
      toast.error("Provide a clear reason of at least five characters.");
      return false;
    }
    return true;
  };

  const updateRole = async () => {
    if (role === currentRole || !validateReason()) return;
    setSubmitting("role");
    try {
      const { error } = await createClient().rpc("admin_change_user_role", {
        p_user_id: userId,
        p_new_role: role,
        p_reason: reason.trim(),
      });
      if (error) throw new Error(error.message);
      toast.success("Role changed and audited.");
      setReason("");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Role change failed.");
    } finally {
      setSubmitting(null);
    }
  };

  const updateStatus = async () => {
    if (status === currentStatus) return;
    if (status !== "active" && !validateReason()) return;
    setSubmitting("status");
    try {
      const { error } = await createClient().rpc("admin_set_account_status", {
        p_user_id: userId,
        p_status: status,
        p_reason: reason.trim() || undefined,
      });
      if (error) throw new Error(error.message);
      toast.success(status === "active" ? "Account restored and audited." : "Account status changed and audited.");
      setReason("");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Account status change failed.");
    } finally {
      setSubmitting(null);
    }
  };

  const reissuePassword = async () => {
    if (!window.confirm("Issue a new temporary password? The current password stops working immediately.")) return;
    setSubmitting("reissue");
    try {
      const response = await fetch(`/api/admin/users/${encodeURIComponent(userId)}`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "reissue_temporary_password" }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string; emailed?: boolean; expiresAt?: string; temporaryPassword?: string;
      };
      if (!response.ok) throw new Error(payload.error ?? "Temporary password could not be issued.");
      if (payload.emailed) toast.success(`A new temporary password was emailed to ${targetEmail}.`);
      else setIssued({ email: targetEmail, temporaryPassword: payload.temporaryPassword ?? "", expiresAt: payload.expiresAt ?? "" });
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Temporary password could not be issued.");
    } finally {
      setSubmitting(null);
    }
  };

  const permanentlyRemove = async () => {
    if (reason.trim().length < 10) {
      toast.error("Provide a specific removal reason of at least ten characters.");
      return;
    }
    if (!confirmationMatches) {
      toast.error("Type the account email exactly to confirm removal.");
      return;
    }
    if (!window.confirm("Permanently remove this empty Auth account? Retained academic history will block the request.")) return;

    setSubmitting("remove");
    try {
      const response = await fetch(`/api/admin/users/${encodeURIComponent(userId)}`, {
        method: "DELETE",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ confirmationEmail: confirmationEmail.trim(), reason: reason.trim() }),
      });
      const payload = (await response.json().catch(() => ({}))) as { error?: string };
      if (!response.ok) {
        throw new Error(payload.error ?? "Permanent removal was blocked.");
      }
      toast.success("Empty Auth account permanently removed and audited.");
      router.push("/users");
      router.refresh();
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Permanent removal failed.");
    } finally {
      setSubmitting(null);
    }
  };

  return (
    <div className="space-y-5">
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <div className="space-y-2">
          <Label>System role</Label>
          <Select value={role} onValueChange={(value) => setRole(value as UserRole)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="learner">Learner</SelectItem>
              <SelectItem value="instructor">Instructor</SelectItem>
              <SelectItem value="admin">Administrator</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button type="button" onClick={updateRole} disabled={role === currentRole || submitting !== null}>
          {submitting === "role" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
          Save role
        </Button>
      </div>
      <div className="grid gap-3 sm:grid-cols-[minmax(0,1fr)_auto] sm:items-end">
        <div className="space-y-2">
          <Label>Account status</Label>
          <Select value={status} onValueChange={(value) => setStatus(value as AccountStatus)}>
            <SelectTrigger><SelectValue /></SelectTrigger>
            <SelectContent>
              <SelectItem value="active">Active</SelectItem>
              <SelectItem value="inactive">Inactive</SelectItem>
              <SelectItem value="deactivated">Deactivated</SelectItem>
              <SelectItem value="pending">Pending</SelectItem>
            </SelectContent>
          </Select>
        </div>
        <Button type="button" variant="outline" onClick={updateStatus} disabled={status === currentStatus || submitting !== null}>
          {submitting === "status" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
          Save status
        </Button>
      </div>
      <div className="space-y-2">
        <Label htmlFor={`account-reason-${userId}`}>Required governance reason</Label>
        <Textarea id={`account-reason-${userId}`} value={reason} onChange={(event) => setReason(event.target.value)} rows={3} placeholder="Why this access change is required" />
      </div>
      <p className="text-xs leading-relaxed text-muted-foreground">
        Role and access changes are enforced by database RPCs and written to the centralized audit log.
      </p>
      {currentStatus === "active" && currentRole !== "admin" ? (
        issued ? (
          <TemporaryPasswordNotice credentials={issued} onDone={() => setIssued(null)} />
        ) : (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-border p-4">
            <div>
              <p className="text-sm font-semibold">Temporary password</p>
              <p className="mt-1 text-xs text-muted-foreground">Email a new 72-hour temporary password; the user must change it at next sign-in.</p>
            </div>
            <Button type="button" variant="outline" onClick={reissuePassword} disabled={submitting !== null}>
              {submitting === "reissue" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
              Issue temporary password
            </Button>
          </div>
        )
      ) : null}
      {currentStatus === "deactivated" ? (
        <div className="space-y-4 rounded-lg border border-destructive/35 bg-destructive/5 p-4">
          <div>
            <p className="text-sm font-semibold text-destructive">Permanent removal safeguard</p>
            <p className="mt-1 text-xs leading-relaxed text-muted-foreground">
              Only an empty Auth identity can be removed. Any academic, class, assessment, content,
              or governance dependency blocks removal and keeps the account deactivated.
            </p>
          </div>
          <div className="space-y-2">
            <Label htmlFor={`remove-confirm-${userId}`}>Type {targetEmail} to confirm</Label>
            <input
              id={`remove-confirm-${userId}`}
              className="flex h-10 w-full rounded-md border border-input bg-background px-3 py-2 text-sm outline-none ring-offset-background focus-visible:ring-2 focus-visible:ring-ring"
              value={confirmationEmail}
              onChange={(event) => setConfirmationEmail(event.target.value)}
              autoComplete="off"
            />
          </div>
          <Button
            type="button"
            variant="destructive"
            onClick={permanentlyRemove}
            disabled={submitting !== null || !confirmationMatches}
          >
            {submitting === "remove" ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
            Permanently remove empty account
          </Button>
        </div>
      ) : null}
    </div>
  );
}
