import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/auth-shell";
import { ForgotPasswordForm } from "@/components/auth/forgot-password-form";

export const metadata: Metadata = { title: "Parola sıfırlama" };

export default function ForgotPasswordPage() {
  return (
    <AuthShell
      title="Parola sıfırlama"
      description="Hesabınıza kayıtlı e-posta adresine bir sıfırlama bağlantısı gönderilir."
    >
      <ForgotPasswordForm />
    </AuthShell>
  );
}
