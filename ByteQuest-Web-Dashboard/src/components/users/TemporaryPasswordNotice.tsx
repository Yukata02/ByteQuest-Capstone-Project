"use client";

import { useState } from "react";
import { Copy, KeyRound } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";

export type IssuedCredentials = { email: string; temporaryPassword: string; expiresAt: string };

/**
 * Shown once when email delivery is not configured: the administrator must pass the
 * temporary password to the user through an approved private channel.
 */
export function TemporaryPasswordNotice({
  credentials,
  onDone,
}: {
  credentials: IssuedCredentials;
  onDone: () => void;
}) {
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try {
      await navigator.clipboard.writeText(credentials.temporaryPassword);
      setCopied(true);
      toast.success("Temporary password copied.");
    } catch {
      toast.error("Copy failed. Select the password and copy it manually.");
    }
  };
  return (
    <div className="space-y-4 rounded-xl border border-amber-400/50 bg-amber-50 p-5 text-sm dark:bg-amber-950/20">
      <div className="flex items-center gap-2 font-semibold text-amber-900 dark:text-amber-200">
        <KeyRound className="h-4 w-4" aria-hidden="true" /> Email delivery is not configured: share this once
      </div>
      <p className="text-muted-foreground">
        Give these credentials to the user privately. The password is not stored or shown again. It expires on{" "}
        <strong>{credentials.expiresAt ? new Date(credentials.expiresAt).toLocaleString() : "the configured expiry"}</strong>,
        and the user must set a new password at first sign-in.
      </p>
      <dl className="grid gap-2 rounded-lg bg-background p-3 font-mono text-[13px]">
        <div className="flex gap-2"><dt className="w-40 text-muted-foreground">Email</dt><dd>{credentials.email}</dd></div>
        <div className="flex gap-2"><dt className="w-40 text-muted-foreground">Temporary password</dt><dd className="select-all font-semibold">{credentials.temporaryPassword}</dd></div>
      </dl>
      <div className="flex justify-end gap-2">
        <Button type="button" variant="outline" onClick={copy}><Copy className="mr-2 h-4 w-4" />{copied ? "Copied" : "Copy password"}</Button>
        <Button type="button" onClick={onDone}>Done</Button>
      </div>
    </div>
  );
}
