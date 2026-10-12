import type { Metadata } from "next";
import { Suspense } from "react";
import { AuthShell } from "@/components/auth/auth-shell";
import { ResetPasswordForm } from "@/components/auth/reset-password-form";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Yeni parola" };

async function Gate() {
  await requireUser();
  return <ResetPasswordForm />;
}

export default function ResetPasswordPage() {
  return (
    <AuthShell title="Yeni parola belirle">
      <Suspense fallback={<p className="text-sm text-muted-foreground">Yükleniyor…</p>}>
        <Gate />
      </Suspense>
    </AuthShell>
  );
}
