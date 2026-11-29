/**
 * Giriş sonrası yönlendirme hedefini doğrular; yalnızca uygulama içi yolları kabul eder.
 * Tarayıcılar `\` karakterini `/` gibi yorumladığından `/\evil.com` da dış adrestir.
 */
export function safeRedirectPath(next: string | null | undefined, fallback = "/"): string {
  if (!next || !next.startsWith("/") || /[\\\u0000-\u001f\u007f]/.test(next)) return fallback;
  try {
    const base = "http://sinav.invalid";
    const url = new URL(next, base);
    if (url.origin !== base) return fallback;
    return `${url.pathname}${url.search}${url.hash}`;
  } catch {
    return fallback;
  }
}
