import { beforeAll, describe, expect, it } from "vitest";
import { createTestDb } from "./harness";

const A = "11111111-1111-1111-1111-111111111111";
const B = "22222222-2222-2222-2222-222222222222";

describe("bildirim tabloları (RLS)", () => {
  let t: Awaited<ReturnType<typeof createTestDb>> & { pa: string; pb: string };

  beforeAll(async () => {
    const db = await createTestDb();
    await db.db.exec(`insert into auth.users values ('${A}','a@x'),('${B}','b@x');`);
    const pa = (await db.as<{ id: string }>(A, `insert into public.student_profiles (owner_user_id, display_name) values ($1,'A') returning id`, [A])).rows[0].id;
    const pb = (await db.as<{ id: string }>(B, `insert into public.student_profiles (owner_user_id, display_name) values ($1,'B') returning id`, [B])).rows[0].id;
    t = { ...db, pa, pb };
    await t.as(A, `insert into public.push_subscriptions (owner_user_id, endpoint, p256dh, auth) values ($1, 'https://push.example/a', 'p'||repeat('x',30), 'authauth')`, [A]);
    await t.as(A, `insert into public.notification_prefs (student_profile_id) values ($1)`, [pa]);
    await t.db.exec(`insert into public.notification_outbox (student_profile_id, event, idempotency_key, payload) values ('${pa}', 'test', 'k1', '{}')`);
  });

  it("abonelik, tercih ve kuyruk yalnızca sahibine görünür", async () => {
    for (const table of ["push_subscriptions", "notification_prefs", "notification_outbox"]) {
      expect((await t.as(A, `select 1 from public.${table}`)).rows).toHaveLength(1);
      expect((await t.as(B, `select 1 from public.${table}`)).rows).toHaveLength(0);
    }
  });

  it("başkası adına abonelik ya da tercih yazılamaz", async () => {
    await expect(
      t.as(B, `insert into public.push_subscriptions (owner_user_id, endpoint, p256dh, auth) values ($1, 'https://push.example/b', 'p'||repeat('x',30), 'authauth')`, [A]),
    ).rejects.toThrow(/row-level security/);
    await expect(t.as(B, `insert into public.notification_prefs (student_profile_id) values ($1)`, [t.pa])).rejects.toThrow(/row-level security/);
  });

  it("kullanıcı kuyruğa yazamaz ve durumunu değiştiremez (yalnızca sunucu)", async () => {
    await expect(
      t.as(A, `insert into public.notification_outbox (student_profile_id, event, idempotency_key, payload) values ($1, 'test', 'k2', '{}')`, [t.pa]),
    ).rejects.toThrow(/permission denied/);
    await expect(t.as(A, `update public.notification_outbox set status = 'sent'`)).rejects.toThrow(/permission denied/);
  });

  it("aynı olay anahtarı iki kez kuyruğa giremez", async () => {
    await expect(
      t.db.exec(`insert into public.notification_outbox (student_profile_id, event, idempotency_key, payload) values ('${t.pa}', 'test', 'k1', '{}')`),
    ).rejects.toThrow(/duplicate key/);
  });

  it("sessiz saat biçimi doğrulanır", async () => {
    await expect(t.as(A, `update public.notification_prefs set quiet_start = '25:99x'`)).rejects.toThrow(/check constraint/);
  });

  it("profil silinince kuyruk ve tercihler de silinir", async () => {
    await t.db.exec(`delete from public.student_profiles where id = '${t.pa}'`);
    const left = await t.db.query<{ n: number }>(`select (select count(*) from public.notification_outbox)::int + (select count(*) from public.notification_prefs)::int as n`);
    expect(left.rows[0].n).toBe(0);
  });
});
