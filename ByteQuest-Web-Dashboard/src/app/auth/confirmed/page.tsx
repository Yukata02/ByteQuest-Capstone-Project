import type { Metadata } from "next";
import Link from "next/link";
import { CircleAlert, CircleCheck } from "lucide-react";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { AuthCard } from "@/components/auth/AuthCard";
import { AuthBrand } from "@/components/auth/AuthBrand";

export const metadata: Metadata = {
  title: "Email verification | ByteQuest",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

export default async function EmailConfirmedPage({
  searchParams,
}: {
  searchParams: Promise<Record<string, string | string[] | undefined>>;
}) {
  const { status } = await searchParams;
  const verified = status === "verified";
  return (
    <AuthLayout centered>
      <AuthCard compact>
        <AuthBrand
          title={verified ? "Email verified" : "Link expired or invalid"}
          subtitle={verified ? "Your ByteQuest account is ready." : "This verification link can no longer be used."}
          centered
        />
        <div className="space-y-4 text-center">
          {verified ? (
            <CircleCheck className="mx-auto h-12 w-12 text-emerald-600" aria-hidden="true" />
          ) : (
            <CircleAlert className="mx-auto h-12 w-12 text-amber-600" aria-hidden="true" />
          )}
          <p className="text-sm leading-relaxed text-muted-foreground">
            {verified
              ? "Open the ByteQuest app on your phone and sign in with your email and password. Instructors and administrators can sign in to the dashboard."
              : "Verification links work once and expire after one hour. Sign in from the ByteQuest app to request a new verification email, or sign up again."}
          </p>
          <Link href="/login" className="inline-block text-sm font-semibold text-primary hover:underline">
            Go to dashboard sign-in
          </Link>
        </div>
      </AuthCard>
    </AuthLayout>
  );
}
