"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { FormState } from "@/lib/auth/actions";
import { requireProfile } from "@/lib/auth/session";
import { addManualTask, deleteTask, fillWeekFromRecommendations, setTaskDone } from "./service";

async function ctx() {
  const { supabase, profile } = await requireProfile();
  return { supabase, profileId: profile.id };
}

const week = z.iso.date();

export async function fillWeekAction(weekStart: string): Promise<{ added: number }> {
  const added = await fillWeekFromRecommendations(await ctx(), week.parse(weekStart));
  revalidatePath("/", "layout");
  return { added };
}

export async function addTaskAction(weekStart: string, _prev: FormState, formData: FormData): Promise<FormState> {
  const r = await addManualTask(await ctx(), week.parse(weekStart), Object.fromEntries(formData));
  if (!r.ok) return { error: r.message };
  revalidatePath("/", "layout");
  return { message: "Görev eklendi." };
}

export async function setTaskDoneAction(id: string, done: boolean) {
  await setTaskDone(await ctx(), z.uuid().parse(id), done);
  revalidatePath("/", "layout");
}

export async function deleteTaskAction(id: string) {
  await deleteTask(await ctx(), z.uuid().parse(id));
  revalidatePath("/", "layout");
}
