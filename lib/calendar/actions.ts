"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { FormState } from "@/lib/auth/actions";
import { requireProfile } from "@/lib/auth/session";
import { logError } from "@/lib/telemetry";
import { addPlannedExam, createCalendarFeed, deletePlannedExam, revokeCalendarFeed } from "./service";

async function ctx() {
  const { supabase, profile } = await requireProfile();
  return { supabase, profileId: profile.id };
}

export async function addPlannedExamAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const r = await addPlannedExam(await ctx(), Object.fromEntries(formData));
  if (!r.ok) return { error: r.message };
  revalidatePath("/", "layout");
  return { message: "Deneme takvime eklendi." };
}

export async function deletePlannedExamAction(id: string) {
  await deletePlannedExam(await ctx(), z.uuid().parse(id));
  revalidatePath("/", "layout");
}

export type FeedState = { webcal?: string; https?: string; google?: string; error?: string } | undefined;

export async function createCalendarFeedAction(_prev: FeedState, formData: FormData): Promise<FeedState> {
  const label = z.string().trim().max(60).safeParse(formData.get("label") ?? "");
  try {
    const urls = await createCalendarFeed(await ctx(), label.success && label.data ? label.data : null);
    revalidatePath("/plan");
    return urls;
  } catch (e) {
    logError("calendar_feed_create_failed", e);
    return { error: "Takvim bağlantısı oluşturulamadı. Lütfen tekrar deneyin." };
  }
}

export async function revokeCalendarFeedAction(id: string) {
  await revokeCalendarFeed(await ctx(), z.uuid().parse(id));
  revalidatePath("/plan");
}
