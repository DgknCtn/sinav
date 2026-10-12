"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireProfile } from "@/lib/auth/session";
import { refreshRecommendations } from "@/lib/exams/service";
import { mergeTopics, setRecommendationStatus } from "./service";

async function ctx() {
  const { supabase, profile } = await requireProfile();
  return { supabase, profileId: profile.id };
}

const statusSchema = z.enum(["pending", "completed", "postponed"]);

export async function setRecommendationStatusAction(id: string, status: string) {
  const s = statusSchema.parse(status);
  await setRecommendationStatus(await ctx(), id, s);
  revalidatePath("/", "layout");
}

export async function changeRecommendationPriorityAction(id: string, priority: number) {
  await setRecommendationStatus(await ctx(), id, "pending", priority);
  revalidatePath("/", "layout");
}

const mergeSchema = z.object({ source: z.uuid(), target: z.uuid() });

export async function mergeTopicsAction(formData: FormData) {
  const parsed = mergeSchema.safeParse(Object.fromEntries(formData));
  if (!parsed.success) return;
  const c = await ctx();
  if (await mergeTopics(c, parsed.data.source, parsed.data.target)) {
    await refreshRecommendations(c);
  }
  revalidatePath("/", "layout");
}
