"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { requireProfile } from "@/lib/auth/session";
import { logError } from "@/lib/telemetry";
import { createShare, revokeShare } from "./service";
import { SHARE_DAYS, type ShareDays } from "./token";

async function ctx() {
  const { supabase, profile } = await requireProfile();
  return { supabase, profileId: profile.id };
}

export type ShareState = { url?: string; error?: string } | undefined;

export async function createShareAction(_prev: ShareState, formData: FormData): Promise<ShareState> {
  const days = Number(formData.get("days"));
  if (!SHARE_DAYS.includes(days as ShareDays)) return { error: "Geçerli bir süre seçin." };
  try {
    const { url } = await createShare(await ctx(), days as ShareDays);
    revalidatePath("/settings");
    return { url };
  } catch (e) {
    logError("report_share_create_failed", e);
    return { error: "Bağlantı oluşturulamadı. Lütfen tekrar deneyin." };
  }
}

export async function revokeShareAction(id: string) {
  await revokeShare(await ctx(), z.uuid().parse(id));
  revalidatePath("/settings");
}
