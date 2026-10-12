import { Suspense } from "react";
import { AppHeader } from "@/components/app/app-header";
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

function PageSkeleton() {
  return (
    <div aria-busy="true" aria-live="polite" className="space-y-4">
      <span className="sr-only">Yükleniyor…</span>
      <div className="h-8 w-48 animate-pulse rounded-md bg-muted" />
      <div className="h-40 animate-pulse rounded-xl bg-muted" />
    </div>
  );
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
        <Suspense fallback={<PageSkeleton />}>
          <ProfileGate>{children}</ProfileGate>
        </Suspense>
      </main>
    </div>
  );
}
