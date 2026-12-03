/*
 * Sınav Takip service worker (elle yazılmış, küçük ve öngörülebilir).
 *  - Statik dosyalar (/_next/static, ikonlar): önce önbellek.
 *  - Sayfa gezintileri: önce ağ; ağ yoksa aynı sayfanın son kopyası, o da yoksa /offline.
 *  - API ve diğer istekler: hiç önbelleğe alınmaz (veri her zaman sunucudan gelir).
 *  - Paylaşım hedefi: Android'de "Paylaş → Sınav Takip" ile gelen PDF geçici olarak
 *    saklanır ve yükleme sayfasına yönlendirilir; sayfa dosyayı alıp normal akışla yükler.
 *  - Bildirimler: sunucudan gelen { title, body, url, tag } gösterilir; dokununca ilgili
 *    sayfa açık bir pencerede açılır ya da yeni pencere açılır.
 */
const VERSION = "v1";
const STATIC = `sinav-static-${VERSION}`;
const PAGES = `sinav-pages-${VERSION}`;
const SHARE = "sinav-share";
const OFFLINE_URL = "/offline";

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches
      .open(STATIC)
      .then((c) => c.addAll([OFFLINE_URL, "/icons/icon-192.png", "/icon.svg"]))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => ![STATIC, PAGES, SHARE].includes(k)).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Oturum kapatılınca cihazdaki sayfa kopyaları silinir
self.addEventListener("message", (event) => {
  if (event.data === "clear-pages") event.waitUntil(caches.delete(PAGES));
});

async function handleShare(request) {
  try {
    const form = await request.formData();
    const file = form.get("file");
    if (file && typeof file !== "string") {
      const cache = await caches.open(SHARE);
      await cache.put(
        "/shared-pdf",
        new Response(file, {
          headers: { "content-type": file.type || "application/pdf", "x-filename": encodeURIComponent(file.name || "sonuc.pdf") },
        }),
      );
      return Response.redirect("/import?paylasim=1", 303);
    }
  } catch {
    // Biçim hatası: kullanıcı dosyayı elle seçer
  }
  return Response.redirect("/import?paylasim=hata", 303);
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (url.origin !== self.location.origin) return;

  if (request.method === "POST" && url.pathname === "/share-target") {
    event.respondWith(handleShare(request));
    return;
  }
  if (request.method !== "GET") return;

  if (url.pathname.startsWith("/_next/static/") || url.pathname.startsWith("/icons/")) {
    event.respondWith(
      caches.match(request).then(
        (hit) =>
          hit ||
          fetch(request).then((res) => {
            if (res.ok) caches.open(STATIC).then((c) => c.put(request, res.clone()));
            return res;
          }),
      ),
    );
    return;
  }

  // Paylaşılan rapor sayfaları cihazda saklanmaz (bağlantı iptal edilince erişim bitmeli)
  if (request.mode === "navigate" && url.pathname.startsWith("/r/")) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetch(request)
        .then((res) => {
          // Yalnızca başarılı ve yönlendirilmemiş sayfalar saklanır (girişe yönlendirme saklanmaz)
          if (res.ok && !res.redirected && url.pathname !== OFFLINE_URL) {
            const copy = res.clone();
            caches.open(PAGES).then((c) => c.put(url.pathname, copy));
          }
          return res;
        })
        .catch(async () => (await caches.match(url.pathname, { cacheName: PAGES })) || caches.match(OFFLINE_URL)),
    );
  }
});

self.addEventListener("push", (event) => {
  let data = {};
  try {
    data = event.data ? event.data.json() : {};
  } catch {
    data = { body: event.data ? event.data.text() : "" };
  }
  event.waitUntil(
    self.registration.showNotification(data.title || "Sınav Takip", {
      body: data.body || "",
      tag: data.tag,
      icon: "/icons/icon-192.png",
      badge: "/icons/badge-96.png",
      lang: "tr",
      data: { url: typeof data.url === "string" && data.url.startsWith("/") ? data.url : "/" },
    }),
  );
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const target = new URL(event.notification.data?.url || "/", self.location.origin).href;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((wins) => {
      const win = wins.find((w) => new URL(w.url).origin === self.location.origin);
      if (win) return win.focus().then((w) => (w || win).navigate(target));
      return self.clients.openWindow(target);
    }),
  );
});
