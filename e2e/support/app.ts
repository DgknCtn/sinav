import { expect, type Page } from "@playwright/test";
import { E2E_EMAIL, E2E_PASSWORD } from "./env";

export async function login(page: Page) {
  await page.goto("/login", { waitUntil: "networkidle" });
  await page.getByLabel("E-posta").fill(E2E_EMAIL);
  await page.getByLabel("Parola", { exact: true }).fill(E2E_PASSWORD);
  await page.getByRole("button", { name: "Giriş yap" }).click();
  await page.waitForURL((u) => !u.pathname.startsWith("/login"));
}

/** Test kullanıcısının tüm verisini uygulamanın kendi akışıyla siler (profil yoksa bir şey yapmaz). */
export async function resetData(page: Page) {
  await page.goto("/settings", { waitUntil: "networkidle" });
  if (page.url().includes("/setup")) return;
  await page.getByLabel("Onay için SİL yazın").fill("sil");
  await page.getByRole("button", { name: "Tüm verilerimi kalıcı olarak sil" }).click();
  await page.waitForURL(/\/setup/);
}

export async function ensureProfile(page: Page, name = "E2E Öğrenci") {
  await page.goto("/", { waitUntil: "networkidle" });
  if (!page.url().includes("/setup")) return;
  await page.getByLabel("Öğrencinin görünen adı").fill(name);
  await page.getByLabel("AYT puan türü").selectOption("SAY");
  await page.getByRole("button", { name: "Profili oluştur" }).click();
  await page.waitForURL((u) => u.pathname === "/");
}

/** Sayfa yatay olarak taşmıyor (yalnızca tablo kutuları kendi içinde kayabilir). */
export async function expectNoHorizontalOverflow(page: Page) {
  // Mobil tarayıcı taşan sayfada düzen genişliğini (innerWidth) de büyütür; gerçek ekranla karşılaştırılır
  const screenWidth = page.viewportSize()!.width;
  const overflow = await page.evaluate(
    (w) => Math.max(document.documentElement.scrollWidth, window.innerWidth) - w,
    screenWidth,
  );
  expect(overflow, `${page.url()} yatay taşıyor`).toBeLessThanOrEqual(0);
}
