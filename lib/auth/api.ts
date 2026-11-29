import "server-only";
import { unstable_rethrow } from "next/navigation";
import { NextResponse } from "next/server";
import { logError } from "@/lib/telemetry";
import { createClient } from "@/lib/supabase/server";

export type ApiContext = {
  supabase: Awaited<ReturnType<typeof createClient>>;
  userId: string;
  profileId: string;
};

/** API uçları için oturum + profil doğrulaması; yönlendirme yerine null döner. */
export async function getApiContext(): Promise<ApiContext | null> {
  const supabase = await createClient();
  const { data } = await supabase.auth.getClaims();
  const userId = data?.claims?.sub;
  if (!userId) return null;
  const { data: profile } = await supabase
    .from("student_profiles")
    .select("id")
    .eq("owner_user_id", userId)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();
  if (!profile) return null;
  return { supabase, userId, profileId: profile.id };
}

export function unauthorized() {
  return NextResponse.json({ error: "unauthorized" }, { status: 401 });
}

export function notFound() {
  return NextResponse.json({ error: "not_found" }, { status: 404 });
}

export function badRequest(message: string, extra?: Record<string, unknown>) {
  return NextResponse.json({ error: "bad_request", message, ...extra }, { status: 400 });
}

export function serverError(message = "İşlem tamamlanamadı.") {
  return NextResponse.json({ error: "server_error", message }, { status: 500 });
}

/** Rota parametresindeki kimliğin UUID biçiminde olduğunu doğrular. */
export function isUuid(v: string) {
  return /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i.test(v);
}

/**
 * Rota işleyicisini sarar: beklenmeyen hatalar HTML hata sayfası yerine JSON 500
 * olarak döner ve teknik ayrıntı yalnızca sunucu loguna yazılır.
 */
export function withErrorHandling<A extends unknown[]>(name: string, handler: (...args: A) => Promise<Response>) {
  return async (...args: A): Promise<Response> => {
    try {
      return await handler(...args);
    } catch (e) {
      unstable_rethrow(e);
      logError(`api_${name}_failed`, e);
      return serverError();
    }
  };
}
