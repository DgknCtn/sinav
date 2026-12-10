import { beforeEach, describe, expect, it, vi } from "vitest";
import { fakeSupabase, type Call } from "../helpers/fake-supabase";

vi.mock("server-only", () => ({}));
const createImportFromPdf = vi.fn();
vi.mock("@/lib/import/service", () => ({ createImportFromPdf: (...a: unknown[]) => createImportFromPdf(...a) }));
const enqueue = vi.fn(async () => {});
vi.mock("@/lib/notify/outbox", () => ({ enqueue: (...a: unknown[]) => enqueue(...(a as [])), drain: vi.fn(async () => ({})) }));

const { syncConnection } = await import("@/lib/sources/sync");
const { ReportNotReadyError, SourceAuthError } = await import("@/lib/sources/types");

const conn = { id: "c1", student_profile_id: "p1", provider: "sinavza", tenancy: "ebkurs", status: "active", last_run_at: null, last_found: null, has_backlog: false };
const exam = (id: string, date: string, name: string, net = 60) => ({ externalId: id, date, name, type: "TYT" as const, totalNet: net, reportUrl: `https://sinavzacdn.azureedge.net/f/${id}.pdf` });

function db(extra: (c: Call) => { data?: unknown } | undefined = () => undefined) {
  return fakeSupabase((c) => {
    const e = extra(c);
    if (e) return e;
    if (c.table === "rpc:get_source_credentials") return { data: { username: "u", password: "p" } };
    if (c.table === "student_profiles") return { data: { owner_user_id: "user-1" } };
    if (c.table === "exams") return { data: [{ exam_date: "2026-10-09", exam_type: "TYT", exam_name: "MİKROORİJİNAL TYT-1" }] };
    return { data: [] };
  });
}

const source = (over: Partial<{ login: () => Promise<void>; listExams: () => Promise<unknown[]>; fetchReport: () => Promise<Uint8Array> }> = {}) => () => ({
  login: async () => {},
  listExams: async () => [exam("1", "2026-10-09", "MİKROORİJİNAL TYT-1"), exam("2", "2026-10-21", "ÖZDEBİR TYT-1", 70)],
  fetchReport: async () => new Uint8Array([37, 80, 68, 70]),
  ...over,
});

beforeEach(() => {
  createImportFromPdf.mockReset();
  enqueue.mockClear();
});

describe("senkron", () => {
  it("yeni karneyi onay kuyruğuna alır, kayıtlı olanı işaretler, bildirim kuyruğa girer", async () => {
    createImportFromPdf.mockResolvedValue({ ok: true, importId: "imp-2" });
    const f = db();
    const r = await syncConnection(f.supabase, conn as never, { makeSource: source() as never, now: new Date("2026-12-03T17:30:00Z") });
    expect(r).toEqual({ ok: true, imported: 1, existing: 1, backlog: 0, failed: 0, waiting: 0 });

    // İçe aktarma sahibin adına ve portal netiyle çapraz kontrolle
    const [ctx, file, cross] = createImportFromPdf.mock.calls[0];
    expect(ctx).toMatchObject({ userId: "user-1", profileId: "p1" });
    expect((file as File).name).toBe("TYT-2026-10-21.pdf");
    expect(cross).toEqual({ totalNet: 70, sourceLabel: "Kurum portalındaki" });

    const items = f.calls.find((c) => c.table === "source_items" && c.op === "upsert")!.payload as { external_id: string; status: string }[];
    expect(items.map((i) => `${i.external_id}:${i.status}`)).toEqual(["1:existing", "2:imported"]);
    expect(f.calls.find((c) => c.table === "source_connections" && c.op === "update")?.payload).toMatchObject({ status: "active", last_found: 1, has_backlog: false, last_error: null });
    expect(enqueue).toHaveBeenCalledWith(expect.anything(), "p1", [expect.objectContaining({ event: "import_ready", key: "import-ready-imp-2" })]);
  });

  it("özet kayıtlar (geçmiş tablosu) çekmeyi engellemez: tam karne alınır", async () => {
    createImportFromPdf.mockResolvedValue({ ok: true, importId: "imp-x" });
    const f = db();
    await syncConnection(f.supabase, conn as never, { makeSource: source() as never });
    const examsQuery = f.calls.find((c) => c.table === "exams")!;
    expect(examsQuery.filters).toContainEqual(["neq", "source_kind", "history_table"]);
  });

  it("karnesi henüz hazır olmayan sınav hata sayılmaz, kayıt bırakılmaz (sonra yeniden denenir)", async () => {
    createImportFromPdf.mockResolvedValue({ ok: true, importId: "imp-9" });
    const f = db((c) => (c.table === "exams" ? { data: [] } : undefined));
    const fetchReport = vi.fn().mockRejectedValueOnce(new ReportNotReadyError("Karne henüz hazır değil.")).mockResolvedValueOnce(new Uint8Array([37, 80, 68, 70]));
    const r = await syncConnection(f.supabase, conn as never, { makeSource: source({ fetchReport }) as never, now: new Date("2026-10-22T09:00:00Z") });
    expect(r).toEqual({ ok: true, imported: 1, existing: 0, backlog: 0, failed: 0, waiting: 1 });
    const items = f.calls.find((c) => c.table === "source_items" && c.op === "upsert")!.payload as { external_id: string }[];
    expect(items.map((i) => i.external_id)).toEqual(["2"]);

    // 21 günü geçince bırakılır ("karnesiz" olarak işaretlenir, bir daha sorulmaz)
    const g = db((c) => (c.table === "exams" ? { data: [] } : undefined));
    const never = vi.fn().mockRejectedValue(new ReportNotReadyError("Karne henüz hazır değil."));
    const late = await syncConnection(g.supabase, conn as never, { makeSource: source({ fetchReport: never }) as never, now: new Date("2026-12-10T09:00:00Z") });
    expect(late).toMatchObject({ imported: 0, failed: 0, waiting: 0 });
    const lateItems = g.calls.find((c) => c.table === "source_items" && c.op === "upsert")!.payload as { status: string }[];
    expect(lateItems.map((i) => i.status)).toEqual(["no_report", "no_report"]);
  });

  it("kimlik reddedilirse durur, karne istemez, sahibine bildirir", async () => {
    const f = db();
    const listExams = vi.fn();
    const r = await syncConnection(f.supabase, conn as never, {
      makeSource: source({ login: async () => Promise.reject(new SourceAuthError("Kullanıcı adı veya parola kabul edilmedi.")), listExams }) as never,
    });
    expect(r).toMatchObject({ ok: false, reason: "auth" });
    expect(listExams).not.toHaveBeenCalled();
    expect(createImportFromPdf).not.toHaveBeenCalled();
    expect(f.calls.find((c) => c.table === "source_connections" && c.op === "update")?.payload).toMatchObject({ status: "auth_failed" });
    expect(enqueue).toHaveBeenCalledWith(expect.anything(), "p1", [expect.objectContaining({ event: "sync_failed" })]);
  });

  it("tek karnenin hatası diğerlerini durdurmaz; hata kısa notla kaydedilir", async () => {
    createImportFromPdf.mockResolvedValueOnce({ ok: false, status: 422, message: "PDF işlenemedi." }).mockResolvedValueOnce({ ok: true, importId: "imp-3" });
    const f = db((c) => (c.table === "exams" ? { data: [] } : undefined));
    const r = await syncConnection(f.supabase, conn as never, { makeSource: source() as never });
    expect(r).toEqual({ ok: true, imported: 1, existing: 0, backlog: 0, failed: 1, waiting: 0 });
    const items = f.calls.find((c) => c.table === "source_items" && c.op === "upsert")!.payload as { status: string; note?: string }[];
    expect(items).toEqual([expect.objectContaining({ status: "failed", note: "PDF işlenemedi." }), expect.objectContaining({ status: "imported" })]);
  });
});
