"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { FormState } from "@/lib/auth/actions";
import { requireProfile } from "@/lib/auth/session";
import { todayInIstanbul } from "@/lib/parser/validate";
import { addStudyLog, deleteStudyLog } from "./service";

async function ctx() {
  const { supabase, profile } = await requireProfile();
  return { supabase, profileId: profile.id };
}

export async function addStudyLogAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const r = await addStudyLog(await ctx(), Object.fromEntries(formData), todayInIstanbul());
  if (!r.ok) return { error: r.message };
  revalidatePath("/", "layout");
  return { message: "Çalışma kaydedildi." };
}

export async function deleteStudyLogAction(id: string) {
  await deleteStudyLog(await ctx(), z.uuid().parse(id));
  revalidatePath("/", "layout");
}
