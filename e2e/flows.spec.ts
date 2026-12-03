import AxeBuilder from "@axe-core/playwright";
import { expect, test } from "@playwright/test";
import { ensureProfile, expectNoHorizontalOverflow, login, resetData } from "./support/app";
import { tytDraft } from "./support/drafts";
import { assertTestAccount, hasCredentials } from "./support/env";

test.describe.configure({ mode: "serial" });
test.skip(!hasCredentials, "E2E_EMAIL/E2E_PASSWORD tanımlı değil");

test.beforeAll(async ({ browser }) => {
  assertTestAccount();
  const page = await browser.newPage();
  await login(page);
  await resetData(page);
  await page.close();
});

test.afterAll(async ({ browser }) => {
  const page = await browser.newPage();
  await login(page);
  await resetData(page);
  await page.close();
});

test.beforeEach(async ({ page }) => {
  await login(page);
});

test("giriş sonrası yönlendirme uygulama dışına çıkmaz", async ({ browser, baseURL }) => {
  const page = await browser.newPage();
  await page.goto("/login?next=/%5Cevil.example/x", { waitUntil: "networkidle" });
  const { E2E_EMAIL, E2E_PASSWORD } = await import("./support/env");
  await page.getByLabel("E-posta").fill(E2E_EMAIL);
  await page.getByLabel("Parola", { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
  expect(new URL(page.url()).origin).toBe(new URL(baseURL!).origin);
  await page.close();
});

test("kurulum ve karşılama", async ({ page }) => {
  await ensureProfile(page);
  await expect(page.getByRole("heading", { name: "İlk denemeni ekleyerek başla" })).toBeVisible();
});

test("elle TYT girişi → kayıt → onaylı silme", async ({ page, isMobile }) => {
  await ensureProfile(page);
  await page.goto("/import");
  await page.getByRole("button", { name: "TYT gir" }).click();
  await page.waitForURL(/\/import\/[0-9a-f-]+$/);
  await page.locator("#exam_name").fill("E2E Elle TYT");
  await page.locator("#exam_date").fill("2026-11-01");
  // Telefonda doğrulama adım adımdır: ders tablosu 2. adımda, kaydet 3. adımda
  if (isMobile) await page.getByRole("button", { name: /^2\. Dersler/ }).click();
  const fill = async (label: string, v: number) => {
    const el = page.locator(`input[aria-label="${label}"]:not([readonly])`);
    await el.fill(String(v));
    await el.blur();
  };
  await fill("Türkçe D", 30);
  await fill("Türkçe Y", 6);
  await expect(page.locator('input[aria-label="Toplam net"]')).toHaveValue("28,5");
  if (isMobile) await page.getByRole("button", { name: "İleri" }).click();
  await page.getByRole("button", { name: "Sınavı kaydet" }).click();
  await page.waitForURL(/\/exams\/[0-9a-f-]+/);
  await expect(page.getByText("Sınav kaydedildi")).toBeVisible();

  await page.getByRole("button", { name: "Sınavı sil" }).click();
  const dialog = page.getByRole("alertdialog");
  await expect(dialog).toContainText("E2E Elle TYT");
  await dialog.getByRole("button", { name: "Kalıcı olarak sil" }).click();
  await page.waitForURL(/\/exams\?deleted=1/);
  await expect(page.getByText("Sınav kaydı silindi.")).toBeVisible();
});

test("öneriden haftalık plan ve görev tamamlama", async ({ page }) => {
  await ensureProfile(page);
  for (const [i, date] of ["2026-10-04", "2026-10-11", "2026-10-18"].entries()) {
    const res = await page.request.post("/api/exams", { data: { draft: tytDraft(`E2E Deneme ${i + 1}`, date), allowDuplicate: true } });
    expect(res.status(), await res.text()).toBe(201);
  }
  await page.goto("/analiz/dersler");
  await expect(page.getByText("Deneme ortalamasına göre", { exact: true })).toBeVisible();
  await expect(page.getByText(/Son 3 denemenin 3'ünde ortalamanın üstünde/)).toBeVisible();
  await expect(page.getByText("Boş ve yanlış dengesi", { exact: true })).toBeVisible();
  await expect(page.getByText("Yanlışların götürdüğü")).toBeVisible();

  await page.goto("/");
  await expect(page.getByText(/Deneme ortalaması 40,00/).first()).toBeVisible();

  await page.goto("/analiz/konular");
  await expect(page.getByRole("heading", { name: "Matematik" })).toBeVisible(); // konu haritası
  // Tek dokunuşla plana ekleme; eklenince "Planda" olur
  await page.getByRole("button", { name: "Oran Orantı konusunu bu haftanın planına ekle" }).click();
  await expect(page.getByRole("link", { name: "Planda" })).toBeVisible();

  await page.goto("/plan");
  const task = page.getByRole("checkbox", { name: /Oran Orantı/ });
  await expect(task).toBeVisible();
  // Önerilerden doldurmak plandaki öneriyi ikinci kez eklemez
  await page.getByRole("button", { name: "Önerilerden planla" }).first().click();
  await expect(task).toHaveCount(1);
  await task.check();
  await expect(page.getByText(/Görev tamamlandı/)).toBeVisible();
  await expect(page.getByText("1/1 tamamlandı")).toBeVisible();
});

test("geçersiz dosya açıklayıcı hatayla reddedilir", async ({ page }) => {
  await ensureProfile(page);
  await page.goto("/import", { waitUntil: "networkidle" }); // dosya seçimi hidrasyondan sonra işlenir
  await page.locator('input[type="file"]').setInputFiles({ name: "not.pdf", mimeType: "application/pdf", buffer: Buffer.from("bu bir pdf değil") });
  // Seçilen dosya kendiliğinden yüklenir
  // Next.js'in sayfa geçişi duyurucusu da role="alert" taşır; mesajla süzülür
  await expect(page.getByRole("alert").filter({ hasText: "geçerli bir PDF değil" })).toBeVisible();
});

test("veli raporu PDF olarak iner", async ({ page }) => {
  await ensureProfile(page);
  const res = await page.request.get("/api/reports?days=90");
  expect(res.status()).toBe(200);
  expect(res.headers()["content-type"]).toBe("application/pdf");
  expect((await res.body()).subarray(0, 5).toString()).toBe("%PDF-");
});

test("paylaşılan rapor: oturumsuz açılır, yalnızca ilk ad görünür, iptal edilince kapanır", async ({ page, browser }) => {
  await ensureProfile(page);
  const res = await page.request.post("/api/exams", { data: { draft: tytDraft("Paylaşım Denemesi", "2026-11-01"), allowDuplicate: true } });
  expect(res.status()).toBe(201);

  await page.goto("/settings");
  await page.getByRole("button", { name: "Paylaşılabilir bağlantı oluştur" }).click();
  const field = page.getByLabel("Bağlantı (yalnızca şimdi gösterilir)");
  await expect(field).toHaveValue(/\/r\/[A-Za-z0-9_-]{43}$/);
  const url = new URL(await field.inputValue());

  // Oturumsuz ziyaretçi
  const visitor = await browser.newContext();
  const v = await visitor.newPage();
  const shared = await v.goto(url.pathname);
  expect(shared?.status()).toBe(200);
  expect(shared?.headers()["referrer-policy"]).toBe("no-referrer");
  await expect(v.getByRole("heading", { level: 1 })).toContainText("gidişatı");
  await expect(v.getByRole("heading", { level: 1 })).not.toContainText("Öğrenci"); // soyad/ikinci ad yok
  await expect(v.getByText("Paylaşım Denemesi").first()).toBeVisible();
  // Uygulama içine bağlantı yok
  expect(await v.locator('a[href^="/exams"], a[href="/settings"]').count()).toBe(0);

  await page.reload();
  await expect(page.getByText("1 kez açıldı")).toBeVisible();
  await page.getByRole("button", { name: /tarihli bağlantıyı iptal et/ }).click();
  await expect(page.getByText("Açık bağlantılar")).toBeHidden();

  // İptal edilen bağlantı veri göstermez (üretimde akış nedeniyle HTTP 200 kalabilir; içerik "bulunamadı")
  await v.goto(url.pathname);
  await expect(v.getByText("Bu bağlantı açılamıyor")).toBeVisible();
  await expect(v.getByText("Paylaşım Denemesi")).toHaveCount(0);
  await v.goto("/r/kisa");
  await expect(v.getByText("Bu bağlantı açılamıyor")).toBeVisible();
  await visitor.close();
});

test("kurum portalı bağlantısı: geçersiz kurum kodu portala gitmeden reddedilir", async ({ page }) => {
  await ensureProfile(page);
  await page.goto("/settings");
  const card = page.locator("[data-slot=card]").filter({ has: page.getByText("Kurum portalından otomatik çekme", { exact: true }) });
  await expect(card.getByLabel("Kurum kodu")).toHaveValue("ebkurs");
  await card.getByLabel("Kurum kodu").fill("EB KURS!");
  await card.getByLabel("Öğrenci kullanıcı adı").fill("12345");
  await card.getByLabel("Parola").fill("deneme");
  await card.getByRole("button", { name: "Bağlan" }).click();
  await expect(card.getByRole("alert")).toHaveText("Kurum kodu yalnızca harf, rakam ve tire içerebilir.");
  // Onay bekleyen yokken liste ve Özet bandı görünmez
  await page.goto("/import");
  await expect(page.getByRole("heading", { name: "Onay bekleyen sonuçlar" })).toHaveCount(0);
});

test("deneme takvimi: ekle, telefon takvimine abone ol, sonuç gelince girildi, aboneliği kaldır", async ({ page, browser }) => {
  await ensureProfile(page);
  const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Europe/Istanbul" }).format(new Date());
  // Özet'in aile görünümünde açılması için en az bir sonuç
  expect((await page.request.post("/api/exams", { data: { draft: tytDraft("Takvim Öncesi", "2026-10-01"), allowDuplicate: true } })).status()).toBe(201);
  await page.goto("/plan");
  const card = page.locator("[data-slot=card]").filter({ has: page.getByText("Deneme takvimi", { exact: true }) });
  await card.getByLabel("Tarih").fill(today);
  await card.getByLabel("Deneme adı").fill("E2E Takvim TYT");
  await card.getByLabel("Saat (isteğe bağlı)").fill("10:15");
  await card.getByRole("button", { name: "Takvime ekle" }).click();
  await expect(card.getByText("E2E Takvim TYT")).toBeVisible();
  await expect(card.getByText("bugün")).toBeVisible();

  // Özet: sıradaki deneme
  await page.goto("/");
  await expect(page.getByText("Sıradaki deneme")).toBeVisible();

  // Abonelik bağlantısı: takvim uygulaması oturumsuz okur
  await page.goto("/plan");
  await card.getByLabel("Hangi telefon? (isteğe bağlı)").fill("E2E telefonu");
  await card.getByRole("button", { name: "Telefon takvimine ekle" }).click();
  const webcal = await card.getByRole("link", { name: "iPhone / Mac Takvimi" }).getAttribute("href");
  expect(webcal).toMatch(/^webcal:\/\/.+\/api\/calendar\/[A-Za-z0-9_-]{43}\.ics$/);
  const path = new URL(webcal!.replace(/^webcal:/, "https:")).pathname;
  const visitor = await browser.newContext();
  const ics = await visitor.request.get(path);
  expect(ics.status()).toBe(200);
  expect(ics.headers()["content-type"]).toContain("text/calendar");
  const body = await ics.text();
  expect(body).toContain("SUMMARY:TYT denemesi · E2E Takvim TYT");
  expect(body).toContain("BEGIN:VALARM");
  expect(body).not.toContain("E2E Öğrenci");

  // Aynı gün TYT sonucu kaydedilince "girildi"
  const res = await page.request.post("/api/exams", { data: { draft: tytDraft("Takvim Sonucu", today), allowDuplicate: true } });
  expect(res.status()).toBe(201);
  await page.goto("/plan");
  await expect(page.getByText("Sıradaki deneme")).toHaveCount(0);
  await page.goto("/");
  await expect(page.getByText("Sıradaki deneme")).toHaveCount(0);

  // Aboneliği kaldır → bağlantı kapanır
  await page.goto("/plan");
  await card.getByRole("button", { name: "E2E telefonu aboneliğini kaldır" }).click();
  await expect(card.getByRole("button", { name: "E2E telefonu aboneliğini kaldır" })).toHaveCount(0);
  expect((await visitor.request.get(path)).status()).toBe(404);
  await visitor.close();
});

test("çalışma günlüğü: kaydet, tutarsız girişi reddet, özete yansısın, sil", async ({ page }) => {
  await ensureProfile(page);
  expect((await page.request.post("/api/exams", { data: { draft: tytDraft("Günlük Öncesi", "2026-10-01"), allowDuplicate: true } })).status()).toBe(201);
  await page.goto("/plan");
  const card = page.locator("[data-slot=card]").filter({ has: page.getByText("Çalışma günlüğü", { exact: true }) });

  // Doğru sayısı soru sayısından fazla olamaz
  await card.getByLabel("Dakika").fill("50");
  await card.getByLabel("Soru").fill("20");
  await card.getByLabel("Doğru").fill("25");
  await card.getByRole("button", { name: "Kaydet" }).click();
  await expect(card.getByRole("alert")).toHaveText("Doğru sayısı çözülen soru sayısından fazla olamaz.");

  await card.getByLabel("Ders", { exact: true }).selectOption({ label: "TYT · Matematik (Matematik)" });
  await card.getByLabel("Dakika").fill("80");
  await card.getByLabel("Soru").fill("40");
  await card.getByLabel("Doğru").fill("30");
  await card.getByRole("button", { name: "Kaydet" }).click();
  await expect(card.getByRole("status").filter({ hasText: "Çalışma kaydedildi." })).toBeVisible();
  await expect(card.getByText("1 sa 20 dk").first()).toBeVisible();
  await expect(card.getByText("%75")).toBeVisible();
  await expect(card.getByText("1 gün")).toBeVisible();

  await page.goto("/");
  await expect(page.getByText("1 sa 20 dk çalışıldı")).toBeVisible();

  await page.goto("/plan");
  await card.getByRole("button", { name: /Matematik 1 sa 20 dk kaydını sil/ }).click();
  await expect(card.getByRole("button", { name: /kaydını sil/ })).toHaveCount(0);
});

test("bildirim tercihleri kaydedilir", async ({ page }) => {
  await ensureProfile(page);
  await page.goto("/settings");
  const card = page.locator("[data-slot=card]").filter({ has: page.getByText("Bildirimler", { exact: true }) });
  const weekly = card.getByRole("checkbox", { name: "Haftalık özet (Pazar akşamı)" });
  await expect(weekly).toBeChecked();
  await weekly.uncheck();
  await card.getByLabel("Başlangıç").fill("23:00");
  await card.getByRole("button", { name: "Tercihleri kaydet" }).click();
  await expect(card.getByRole("status").filter({ hasText: "Bildirim tercihleri kaydedildi." })).toBeVisible();

  await page.reload();
  await expect(weekly).not.toBeChecked();
  await expect(card.getByLabel("Başlangıç")).toHaveValue("23:00");
  await expect(card.getByRole("checkbox", { name: "Yeni deneme sonucu kaydedildi" })).toBeChecked();
});

test("ana sayfalar taşmaz ve ciddi erişilebilirlik hatası içermez", async ({ page }, info) => {
  await ensureProfile(page);
  for (const path of ["/", "/exams", "/analiz/konular", "/analiz/dersler", "/analiz/hedefler", "/plan", "/import", "/settings", "/settings/durum"]) {
    await page.goto(path, { waitUntil: "networkidle" });
    await expectNoHorizontalOverflow(page);
    const { violations } = await new AxeBuilder({ page }).withTags(["wcag2a", "wcag2aa"]).analyze();
    const serious = violations.filter((v) => v.impact === "serious" || v.impact === "critical");
    expect(serious.map((v) => `${path}: ${v.id} (${v.nodes.length})`), `axe ${info.project.name}`).toEqual([]);
  }
});

test("mobilde alt menü, masaüstünde üst menü; Analiz sekmeleri", async ({ page, isMobile }) => {
  await ensureProfile(page);
  await page.goto("/");
  if (isMobile) {
    await page.getByRole("button", { name: "Daha fazla" }).click();
    await page.getByRole("link", { name: "Dersler" }).click();
  } else {
    await expect(page.getByRole("button", { name: "Daha fazla" })).toBeHidden();
    await page.getByRole("navigation", { name: "Ana menü" }).getByRole("link", { name: "Analiz" }).click();
    await page.getByRole("navigation", { name: "Analiz bölümleri" }).getByRole("link", { name: "Dersler" }).click();
  }
  await expect(page).toHaveURL(/\/analiz\/dersler/);
  await expect(page.getByRole("navigation", { name: "Analiz bölümleri" }).getByRole("link", { name: "Dersler" })).toHaveAttribute("aria-current", "page");
  // Eski adresler yeni bölüme yönlendirilir
  await page.goto("/topics");
  await expect(page).toHaveURL(/\/analiz\/konular/);
});
