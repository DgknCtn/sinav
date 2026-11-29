"use server";

import { revalidatePath } from "next/cache";
import type { FormState } from "@/lib/auth/actions";
import { requireProfile } from "@/lib/auth/session";
import { deleteSubjectTarget, saveSubjectTarget } from "./service";

async function ctx() {
  const { supabase, profile } = await requireProfile();
  return { supabase, profileId: profile.id };
}

export async function saveSubjectTargetAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const r = await saveSubjectTarget(await ctx(), Object.fromEntries(formData));
  if (!r.ok) return { error: r.message };
  revalidatePath("/", "layout");
  return { message: "Ders hedefi kaydedildi." };
}

export async function deleteSubjectTargetAction(id: string) {
  await deleteSubjectTarget(await ctx(), id);
  revalidatePath("/", "layout");
}
