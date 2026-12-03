import { beforeAll, describe, expect, it } from "vitest";
import { createTestDb } from "./harness";

const A = "11111111-1111-1111-1111-111111111111";
const B = "22222222-2222-2222-2222-222222222222";

describe("kaynak bağlantıları (Vault + RLS)", () => {
  let t: Awaited<ReturnType<typeof createTestDb>>;
  let conn: string;

  const asRole = async <T,>(role: string, sql: string, params: unknown[] = []) => {
    await t.db.exec(`reset role; set role ${role};`);
    try {
      return await t.db.query<T>(sql, params);
    } finally {
      await t.db.exec("reset role");
    }
  };

  beforeAll(async () => {
    t = await createTestDb();
    await t.db.exec(`insert into auth.users values ('${A}','a@x'),('${B}','b@x');`);
    await t.as(A, `insert into public.student_profiles (owner_user_id, display_name) values ($1,'A')`, [A]);
    await t.as(B, `insert into public.student_profiles (owner_user_id, display_name) values ($1,'B')`, [B]);
    conn = (
      await t.as<{ id: string }>(A, `select public.save_source_credentials('sinavza', 'ebkurs', '10012345678', 'gizli-parola') as id`)
    ).rows[0].id;
  });

  it("kimlik bilgisi tabloda değil Vault'ta; tabloda yalnızca maskeli kullanıcı adı", async () => {
    const r = await t.as<Record<string, unknown>>(A, "select * from public.source_connections");
    expect(r.rows).toHaveLength(1);
    expect(r.rows[0].username_hint).toBe("•••••••5678");
    expect(JSON.stringify(r.rows[0])).not.toMatch(/gizli-parola|10012345678/);
  });

  it("kullanıcı kimlik bilgisini okuyamaz; sunucu (service_role) okur", async () => {
    await expect(t.as(A, "select public.get_source_credentials($1)", [conn])).rejects.toThrow(/permission denied/);
    await expect(asRole("anon", "select public.get_source_credentials($1)", [conn])).rejects.toThrow(/permission denied/);
    const r = await asRole<{ c: { username: string; password: string } }>("service_role", "select public.get_source_credentials($1) as c", [conn]);
    expect(r.rows[0].c).toEqual({ username: "10012345678", password: "gizli-parola" });
  });

  it("yeniden kaydetmek aynı bağlantıyı günceller, durumu sıfırlar", async () => {
    await t.db.exec(`update public.source_connections set status = 'auth_failed', last_error = 'x'`);
    const again = (await t.as<{ id: string }>(A, `select public.save_source_credentials('sinavza', 'ebkurs', '10012345678', 'yeni-parola') as id`)).rows[0].id;
    expect(again).toBe(conn);
    const c = await asRole<{ c: { password: string } }>("service_role", "select public.get_source_credentials($1) as c", [conn]);
    expect(c.rows[0].c.password).toBe("yeni-parola");
    expect((await t.as<{ status: string }>(A, "select status from public.source_connections")).rows[0].status).toBe("active");
  });

  it("başkası göremez, silemez; kullanıcı tabloya doğrudan yazamaz", async () => {
    expect((await t.as(B, "select 1 from public.source_connections")).rows).toHaveLength(0);
    await expect(t.as(B, "select public.delete_source_connection($1)", [conn])).rejects.toThrow(/connection_not_found/);
    await expect(t.as(A, "update public.source_connections set status = 'active'")).rejects.toThrow(/permission denied/);
    await expect(
      t.as(A, "insert into public.source_items (connection_id, external_id, status) values ($1, '1', 'imported')", [conn]),
    ).rejects.toThrow(/permission denied/);
  });

  it("geçersiz giriş reddedilir", async () => {
    await expect(t.as(A, `select public.save_source_credentials('baska', 'ebkurs', 'kullanici', 'parola')`)).rejects.toThrow(/invalid_credentials_input/);
    await expect(t.as(A, `select public.save_source_credentials('sinavza', 'EB KURS', 'kullanici', 'parola')`)).rejects.toThrow(/invalid_credentials_input/);
  });

  it("profil silinince (tüm verileri sil) Vault'ta sahipsiz parola kalmaz", async () => {
    const other = (await t.as<{ id: string }>(B, `select public.save_source_credentials('sinavza', 'ebkurs', '20012345678', 'b-parola') as id`)).rows[0].id;
    expect(other).toBeTruthy();
    await t.as(B, "delete from public.student_profiles where owner_user_id = $1", [B]);
    expect((await t.db.query("select 1 from vault.secrets where secret like '%b-parola%'")).rows).toHaveLength(0);
  });

  it("silmek Vault'taki kimlik bilgisini de siler", async () => {
    await t.as(A, "select public.delete_source_connection($1)", [conn]);
    expect((await t.as(A, "select 1 from public.source_connections")).rows).toHaveLength(0);
    expect((await t.db.query("select 1 from vault.secrets where name like 'source:%'")).rows).toHaveLength(0);
  });
});
