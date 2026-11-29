"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import type { FormState } from "@/lib/auth/actions";
import { requireProfile } from "@/lib/auth/session";
import { logError } from "@/lib/telemetry";
import { isDeleteConfirmation } from "./confirm";
import { deleteAllData } from "./service";

const profileSchema = z.object({
  display_name: z.string().trim().min(1, "Görünen ad gerekli.").max(80),
  exam_year: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : Number(v)))
    .refine((v) => v === null || (Number.isInteger(v) && v >= 2020 && v <= 2100), { message: "Geçerli bir yıl girin." }),
  institution_name: z.string().trim().max(120).transform((v) => v || null),
  class_name: z.string().trim().max(120).transform((v) => v || null),
  default_score_type: z
    .string()
    .optional()
    .transform((v) => (v ? v : null))
    .refine((v) => v === null || ["SAY", "EA", "SÖZ", "DİL"].includes(v), { message: "Geçerli bir puan türü seçin." }),
  yks_date: z
    .string()
    .optional()
    .transform((v) => (v ? v : null))
    .refine((v) => v === null || /^\d{4}-\d{2}-\d{2}$/.test(v), { message: "Geçerli bir YKS tarihi girin." }),
});

export async function updateProfileAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = profileSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };
  const { supabase, profile } = await requireProfile();
  const { error } = await supabase.from("student_profiles").update(parsed.data).eq("id", profile.id);
  if (error) return { error: "Profil güncellenemedi." };
  revalidatePath("/", "layout");
  return { message: "Profil güncellendi." };
}

export async function deleteAllDataAction(_prev: FormState, formData: FormData): Promise<FormState> {
  if (!isDeleteConfirmation(formData.get("confirm"))) return { error: "Onaylamak için kutuya SİL yazın." };
  const { supabase, userId, profile } = await requireProfile();
  try {
    await deleteAllData({ supabase, userId, profileId: profile.id });
  } catch (e) {
    logError("delete_all_data_failed", e);
    return { error: "Veriler silinemedi; profil ve sınavlar korunuyor. Lütfen tekrar deneyin." };
  }
  revalidatePath("/", "layout");
  redirect("/setup");
}
