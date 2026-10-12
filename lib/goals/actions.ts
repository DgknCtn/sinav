"use server";

import { revalidatePath } from "next/cache";
import { requireProfile } from "@/lib/auth/session";
import type { FormState } from "@/lib/auth/actions";
import { createGoal, deleteGoal, updateGoal } from "./service";

async function ctx() {
  const { supabase, profile } = await requireProfile();
  return { supabase, profileId: profile.id };
}

export async function createGoalAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const r = await createGoal(await ctx(), Object.fromEntries(formData));
  if (!r.ok) return { error: r.message };
  revalidatePath("/", "layout");
  return { message: "Hedef eklendi." };
}

export async function updateGoalAction(id: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const r = await updateGoal(await ctx(), id, Object.fromEntries(formData));
  if (!r.ok) return { error: r.message };
  revalidatePath("/", "layout");
  return { message: "Hedef güncellendi." };
}

export async function setGoalActiveAction(id: string, active: boolean) {
  await updateGoal(await ctx(), id, { is_active: active });
  revalidatePath("/", "layout");
}

export async function deleteGoalAction(id: string) {
  await deleteGoal(await ctx(), id);
  revalidatePath("/", "layout");
}
