"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Check, Loader2, X } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Label } from "@/components/ui/label";
import { createClient } from "@/lib/supabase/client";
import { PasswordInput } from "./PasswordInput";

const rules = [
  { label: "At least 12 characters", test: (value: string) => value.length >= 12 },
  { label: "An uppercase letter", test: (value: string) => /[A-Z]/.test(value) },
  { label: "A lowercase letter", test: (value: string) => /[a-z]/.test(value) },
  { label: "A number", test: (value: string) => /\d/.test(value) },
];

export function ForcedPasswordChangeForm() {
  const router = useRouter();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const valid = rules.every((rule) => rule.test(password)) && password === confirm;

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!valid) return;
    setSaving(true);
    setError("");
    try {
      const response = await fetch("/api/auth/change-password", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ password }),
      });
      const payload = (await response.json().catch(() => ({}))) as { error?: string; code?: string };
      if (!response.ok) {
        if (payload.code === "TEMP_PASSWORD_EXPIRED") {
          await createClient().auth.signOut({ scope: "local" });
          router.replace("/login?error=temp_password_expired");
          return;
        }
        throw new Error(payload.error ?? "Your password could not be changed.");
      }
      toast.success("Password updated. Welcome to ByteQuest.");
      router.replace("/dashboard");
      router.refresh();
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "Your password could not be changed.");
    } finally {
      setSaving(false);
    }
  };

  const signOut = async () => {
    await createClient().auth.signOut({ scope: "local" });
    router.replace("/login");
    router.refresh();
  };

  return (
    <form onSubmit={submit} className="space-y-4">
      <div className="space-y-2">
        <Label htmlFor="new-password">New password</Label>
        <PasswordInput id="new-password" value={password} onChange={setPassword} autoComplete="new-password" placeholder="Choose a new password" />
      </div>
      <ul className="grid gap-1 text-xs" aria-label="Password requirements">
        {rules.map((rule) => {
          const ok = rule.test(password);
          return (
            <li key={rule.label} className={`flex items-center gap-1.5 ${ok ? "text-emerald-600" : "text-muted-foreground"}`}>
              {ok ? <Check className="h-3.5 w-3.5" aria-hidden="true" /> : <X className="h-3.5 w-3.5" aria-hidden="true" />}
              {rule.label}
            </li>
          );
        })}
      </ul>
      <div className="space-y-2">
        <Label htmlFor="confirm-password">Confirm new password</Label>
        <PasswordInput id="confirm-password" value={confirm} onChange={setConfirm} autoComplete="new-password" placeholder="Type it again" error={confirm.length > 0 && confirm !== password} />
        {confirm.length > 0 && confirm !== password ? <p className="text-xs text-destructive">Passwords do not match.</p> : null}
      </div>
      {error ? <p role="alert" className="text-sm text-destructive">{error}</p> : null}
      <Button type="submit" className="h-11 w-full" disabled={!valid || saving}>
        {saving ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
        Save new password
      </Button>
      <button type="button" onClick={signOut} className="w-full cursor-pointer text-center text-sm text-muted-foreground hover:text-foreground">
        Sign out instead
      </button>
    </form>
  );
}
