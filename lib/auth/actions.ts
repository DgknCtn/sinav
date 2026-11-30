"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { getSiteUrl } from "@/lib/supabase/env";
import { createClient } from "@/lib/supabase/server";

export type FormState = { error?: string; message?: string } | undefined;

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}

/** Bu hesabın tüm cihazlardaki oturumlarını kapatır (kaybolan telefon vb.). */
export async function signOutEverywhere() {
  const supabase = await createClient();
  await supabase.auth.signOut({ scope: "global" });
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
