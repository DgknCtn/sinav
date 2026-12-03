"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import type { FormState } from "@/lib/auth/actions";
import { requireProfile } from "@/lib/auth/session";
import { logError } from "@/lib/telemetry";
import { NOTIFY_EVENTS } from "./events";

const hhmm = z.string().regex(/^([01]\d|2[0-3]):[0-5]\d$/, "Saat SS:DD biçiminde olmalı.");

export async function saveNotificationPrefsAction(_prev: FormState, formData: FormData): Promise<FormState> {
  const { supabase, profile } = await requireProfile();
  const quiet = z.object({ quiet_start: hhmm, quiet_end: hhmm }).safeParse({
    quiet_start: formData.get("quiet_start"),
    quiet_end: formData.get("quiet_end"),
  });
  if (!quiet.success) return { error: quiet.error.issues[0].message };

  const events = Object.fromEntries(NOTIFY_EVENTS.map((e) => [e.key, formData.get(`event_${e.key}`) === "on"]));
  const { error } = await supabase
    .from("notification_prefs")
    .upsert({ student_profile_id: profile.id, events, ...quiet.data }, { onConflict: "student_profile_id" });
  if (error) {
    logError("notification_prefs_save_failed", error);
    return { error: "Tercihler kaydedilemedi. Lütfen tekrar deneyin." };
  }
  revalidatePath("/settings");
  return { message: "Bildirim tercihleri kaydedildi." };
}

/** Kayıtlı bir cihazı (ör. kaybolan telefon) bildirimlerden çıkarır. */
export async function removeDeviceAction(id: string): Promise<void> {
  const { supabase } = await requireProfile();
  if (!z.uuid().safeParse(id).success) return;
  const { error } = await supabase.from("push_subscriptions").delete().eq("id", id);
  if (error) logError("push_device_remove_failed", error);
  revalidatePath("/settings");
}
