import type { Metadata } from "next";
import { AuthLayout } from "@/components/auth/AuthLayout";
import { AuthCard } from "@/components/auth/AuthCard";
import { AuthBrand } from "@/components/auth/AuthBrand";
import { ForcedPasswordChangeForm } from "@/components/auth/ForcedPasswordChangeForm";

export const metadata: Metadata = {
  title: "Set your new password | ByteQuest",
  referrer: "no-referrer",
  robots: { index: false, follow: false },
};

export default function ChangePasswordPage() {
  return (
    <AuthLayout centered>
      <AuthCard compact>
        <AuthBrand
          title="Set your new password"
          subtitle="Your account was created with a temporary password. Choose your own before continuing."
          centered
        />
        <ForcedPasswordChangeForm />
      </AuthCard>
    </AuthLayout>
  );
}
