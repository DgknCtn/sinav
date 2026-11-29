import { Suspense } from "react";
import { AppHeader } from "@/components/app/app-header";
import { DashboardSkeleton } from "@/components/app/page-skeletons";
import { requireProfile } from "@/lib/auth/session";

async function ProfileName() {
  const { profile } = await requireProfile();
  return <>{profile.display_name}</>;
}

/** Oturum ve profil doğrulanmadan sayfa içeriği gösterilmez. */
async function ProfileGate({ children }: { children: React.ReactNode }) {
  await requireProfile();
  return <>{children}</>;
}

export default function AppLayout({ children }: LayoutProps<"/">) {
  return (
    <div className="flex min-h-svh flex-col bg-muted/30">
      <AppHeader
        profileName={
          <Suspense fallback={null}>
            <ProfileName />
          </Suspense>
        }
      />
      <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-6 sm:py-8">
        <Suspense fallback={<DashboardSkeleton />}>
          <ProfileGate>{children}</ProfileGate>
        </Suspense>
      </main>
    </div>
  );
}
