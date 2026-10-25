import "server-only";
import { cache } from "react";
import { connection } from "next/server";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

/**
 * Oturumu sunucu tarafında doğrular (JWT imzası kontrol edilir).
 * Proxy yönlendirmesine güvenilmez; her korumalı sayfa/eylem bunu çağırmalıdır.
 */
export const requireUser = cache(async () => {
  // getClaims() token süresini Date.now() ile karşılaştırır; prefetch
  // prerender'ında çalışmaması için istek anına ertelenir.
  await connection();
  const supabase = await createClient();
  const { data, error } = await supabase.auth.getClaims();
  const claims = data?.claims;
  if (error || !claims?.sub) redirect("/login");
  return {
    supabase,
    userId: claims.sub,
    email: typeof claims.email === "string" ? claims.email : null,
  };
});

/** İlk sürümde hesap başına tek profil; bulunamazsa kurulum sayfasına yönlendirir. */
export const requireProfile = cache(async () => {
  const ctx = await requireUser();
  const { data: profile, error } = await ctx.supabase
    .from("student_profiles")
    .select("id, display_name, exam_year, institution_name, class_name")
    .eq("owner_user_id", ctx.userId)
    .order("created_at", { ascending: true })
    .limit(1)
    .maybeSingle();

  if (error) throw new Error("Öğrenci profili okunamadı.");
  if (!profile) redirect("/setup");
  return { ...ctx, profile };
});
