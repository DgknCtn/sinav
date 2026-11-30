"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getSiteUrl } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";
import { logError, track } from "@/lib/telemetry";
import { safeRedirectPath } from "./redirect";

export type FormState = { error?: string; message?: string } | undefined;

const loginSchema = z.object({
  email: z.email("Geçerli bir e-posta adresi girin."),
  password: z.string().min(1, "Parola gerekli."),
  next: z.string().optional(),
});

export async function signIn(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = loginSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const supabase = await createClient();
  const { error } = await supabase.auth.signInWithPassword({
    email: parsed.data.email,
    password: parsed.data.password,
  });
  if (error) {
    // "Parola hatalı" yalnızca Supabase gerçekten yanlış kimlik bilgisi dediğinde gösterilir;
    // ağ, yapılandırma (ör. geçersiz API anahtarı) ve hız sınırı hataları ayrı bildirilir.
    if (error.code === "invalid_credentials") return { error: "E-posta veya parola hatalı." };
    if (error.status === 429) return { error: "Çok fazla deneme yapıldı. Birkaç dakika sonra tekrar deneyin." };
    logError("login_failed", error, { status: error.status ?? null });
    return { error: "Giriş şu anda yapılamıyor. Lütfen biraz sonra tekrar deneyin." };
  }
  track("login_succeeded");

  redirect(safeRedirectPath(parsed.data.next));
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

const forgotSchema = z.object({ email: z.email("Geçerli bir e-posta adresi girin.") });

export async function requestPasswordReset(
  _prev: FormState,
  formData: FormData,
): Promise<FormState> {
  const parsed = forgotSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const siteUrl = getSiteUrl();
  const supabase = await createClient();
  await supabase.auth.resetPasswordForEmail(parsed.data.email, {
    redirectTo: `${siteUrl}/auth/confirm?next=/reset-password`,
  });
  // Hesabın var olup olmadığını sızdırmamak için her durumda aynı mesaj
  return {
    message: "Bu adrese kayıtlı bir hesap varsa şifre sıfırlama bağlantısı gönderildi.",
  };
}

const resetSchema = z
  .object({
    password: z.string().min(10, "Parola en az 10 karakter olmalı."),
    confirm: z.string(),
  })
  .refine((d) => d.password === d.confirm, { message: "Parolalar eşleşmiyor." });

export async function updatePassword(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = resetSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const supabase = await createClient();
  const { error } = await supabase.auth.updateUser({ password: parsed.data.password });
  if (error) return { error: "Parola güncellenemedi. Bağlantının süresi dolmuş olabilir." };

  redirect("/");
}
