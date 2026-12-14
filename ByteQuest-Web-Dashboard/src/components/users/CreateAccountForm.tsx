"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Loader2, MailCheck, UserPlus } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { TemporaryPasswordNotice, type IssuedCredentials } from "./TemporaryPasswordNotice";

export function CreateAccountForm() {
  const router = useRouter();
  const [fullName, setFullName] = useState("");
  const [email, setEmail] = useState("");
  const [role, setRole] = useState<"learner" | "instructor">("instructor");
  const [submitting, setSubmitting] = useState(false);
  const [issued, setIssued] = useState<IssuedCredentials | null>(null);

  const handleSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    setSubmitting(true);
    try {
      const response = await fetch("/api/admin/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ fullName, email, role }),
      });
      const payload = (await response.json().catch(() => ({}))) as {
        error?: string;
        emailed?: boolean;
        expiresAt?: string;
        temporaryPassword?: string;
      };
      if (!response.ok) {
        throw new Error(payload.error || "Account creation failed.");
      }
      const label = role === "instructor" ? "Instructor" : "Learner";
      if (payload.emailed) {
        toast.success(`${label} account created. The temporary password was emailed to ${email}.`);
        router.push("/users");
        router.refresh();
        return;
      }
      toast.success(`${label} account created.`);
      setIssued({ email, temporaryPassword: payload.temporaryPassword ?? "", expiresAt: payload.expiresAt ?? "" });
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Account creation failed.");
    } finally {
      setSubmitting(false);
    }
  };

  if (issued) {
    return (
      <TemporaryPasswordNotice
        credentials={issued}
        onDone={() => {
          router.push("/users");
          router.refresh();
        }}
      />
    );
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-5">
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2"><Label htmlFor="full-name">Full name</Label><Input id="full-name" value={fullName} onChange={(event) => setFullName(event.target.value)} minLength={2} maxLength={160} required /></div>
        <div className="space-y-2"><Label htmlFor="account-email">Email</Label><Input id="account-email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required /></div>
      </div>
      <div className="grid gap-4 sm:grid-cols-2">
        <div className="space-y-2"><Label>Initial role</Label><Select value={role} onValueChange={(value) => setRole(value as "learner" | "instructor")}><SelectTrigger><SelectValue /></SelectTrigger><SelectContent><SelectItem value="instructor">Instructor</SelectItem><SelectItem value="learner">Learner</SelectItem></SelectContent></Select></div>
        <div className="flex gap-3 rounded-xl border border-primary/20 bg-primary/[0.04] p-3 text-xs leading-relaxed text-muted-foreground">
          <MailCheck className="mt-0.5 h-4 w-4 shrink-0 text-primary" aria-hidden="true" />
          <p>ByteQuest generates a secure temporary password and emails it to this address. It expires in 72 hours, and the user must choose a new password at first sign-in.</p>
        </div>
      </div>
      <div className="flex justify-end gap-2"><Button type="button" variant="outline" onClick={() => router.back()}>Cancel</Button><Button type="submit" disabled={submitting}>{submitting ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <UserPlus className="mr-2 h-4 w-4" />}Create account</Button></div>
    </form>
  );
}
