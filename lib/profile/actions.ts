"use server";

import { redirect } from "next/navigation";
import { z } from "zod";
import { requireUser } from "@/lib/auth/session";
import type { FormState } from "@/lib/auth/actions";

const optionalText = z
  .string()
  .trim()
  .max(120)
  .transform((v) => (v === "" ? null : v));

const profileSchema = z.object({
  display_name: z.string().trim().min(1, "Görünen ad gerekli.").max(80),
  exam_year: z
    .string()
    .trim()
    .transform((v) => (v === "" ? null : Number(v)))
    .refine((v) => v === null || (Number.isInteger(v) && v >= 2020 && v <= 2100), {
      message: "Geçerli bir sınav yılı girin.",
    }),
  institution_name: optionalText,
  class_name: optionalText,
  default_score_type: z
    .string()
    .optional()
    .transform((v) => (v ? v : null))
    .refine((v) => v === null || ["SAY", "EA", "SÖZ", "DİL"].includes(v), { message: "Geçerli bir puan türü seçin." }),
});

export async function createProfile(_prev: FormState, formData: FormData): Promise<FormState> {
  const parsed = profileSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return { error: parsed.error.issues[0]?.message };

  const { supabase, userId } = await requireUser();

  const { data: existing } = await supabase
    .from("student_profiles")
    .select("id")
    .eq("owner_user_id", userId)
    .limit(1)
    .maybeSingle();

  if (!existing) {
    const { error } = await supabase
      .from("student_profiles")
      .insert({ ...parsed.data, owner_user_id: userId });
    if (error) return { error: "Profil kaydedilemedi. Lütfen tekrar deneyin." };
  }

  redirect("/?welcome=1");
}
