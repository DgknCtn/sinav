import type { Metadata } from "next";
import { Suspense } from "react";
import { redirect } from "next/navigation";
import { AuthShell } from "@/components/auth/auth-shell";
import { SetupForm } from "@/components/app/setup-form";
import { requireUser } from "@/lib/auth/session";

export const metadata: Metadata = { title: "Profil kurulumu" };

async function Gate() {
  const { supabase, userId } = await requireUser();
  const { data: profile } = await supabase
    .from("student_profiles")
    .select("id")
    .eq("owner_user_id", userId)
    .limit(1)
    .maybeSingle();
  if (profile) redirect("/");
  return <SetupForm defaultYear={new Date().getFullYear() + 1} />;
}

export default function SetupPage() {
  return (
    <AuthShell
      title="Öğrenci profili"
      description="Sınav kayıtları bu profile bağlanır. Hedef bilgilerini daha sonra ekleyebilirsiniz."
    >
      <Suspense fallback={<p className="text-sm text-muted-foreground">Yükleniyor…</p>}>
        <Gate />
      </Suspense>
    </AuthShell>
  );
}
