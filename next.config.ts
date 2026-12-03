import type { NextConfig } from "next";

const isDev = process.env.NODE_ENV === "development";
const supabaseOrigin = process.env.NEXT_PUBLIC_SUPABASE_URL ? new URL(process.env.NEXT_PUBLIC_SUPABASE_URL).origin : "";

// Nonce kullanılmıyor: nonce her sayfayı dinamik işlemeye zorlar ve PPR statik kabuğuyla uyumsuzdur.
// Dış script/stil kaynağı yoktur; recharts satır içi stil kullandığından style-src 'unsafe-inline' gerekir.
// PDF önizlemesi Supabase Storage imzalı URL'ini iframe'de açar.
const contentSecurityPolicy = [
  "default-src 'self'",
  `script-src 'self' 'unsafe-inline'${isDev ? " 'unsafe-eval'" : ""}`,
  "style-src 'self' 'unsafe-inline'",
  `img-src 'self' blob: data: ${supabaseOrigin}`,
  "font-src 'self'",
  `connect-src 'self' ${supabaseOrigin}${isDev ? " ws:" : ""}`,
  `frame-src ${supabaseOrigin || "'none'"}`,
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
  ...(isDev ? [] : ["upgrade-insecure-requests"]),
].join("; ");

const securityHeaders = [
  { key: "Content-Security-Policy", value: contentSecurityPolicy },
  { key: "Cross-Origin-Opener-Policy", value: "same-origin" },
  { key: "X-Content-Type-Options", value: "nosniff" },
  { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
  { key: "X-Frame-Options", value: "DENY" },
  { key: "Permissions-Policy", value: "camera=(), microphone=(), geolocation=(), interest-cohort=()" },
  { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
  { key: "X-Robots-Tag", value: "noindex, nofollow" },
];

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  poweredByHeader: false,
  // Geliştirme göstergesi ekran görüntülerine ve görsel testlere karışmasın
  devIndicators: false,
  // pdf.js sunucuda paketlenmeden Node modülü olarak yüklenir
  serverExternalPackages: ["unpdf", "@react-pdf/renderer"],
  // Rapor yazı tipleri çalışma anında diskten okunur; sunucusuz pakete dahil edilmeli
  outputFileTracingIncludes: { "/api/reports": ["./lib/report/fonts/*.ttf"] },
  // Analiz bölümü birleştirildi; eski yer imleri ve bağlantılar çalışmaya devam eder
  async redirects() {
    return [
      { source: "/topics", destination: "/analiz/konular", permanent: false },
      { source: "/subjects", destination: "/analiz/dersler", permanent: false },
      { source: "/goals", destination: "/analiz/hedefler", permanent: false },
    ];
  },
  async headers() {
    return [
      { source: "/:path*", headers: securityHeaders },
      // Service worker her açılışta yenisi var mı diye kontrol edilir
      { source: "/sw.js", headers: [{ key: "Cache-Control", value: "no-cache" }, { key: "Service-Worker-Allowed", value: "/" }] },
      // Paylaşılan rapor: adresteki anahtar başka siteye (Referer) gitmesin, önbelleğe ve arama motoruna girmesin
      {
        source: "/r/:token",
        headers: [
          { key: "Referrer-Policy", value: "no-referrer" },
          { key: "Cache-Control", value: "private, no-store" },
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
        ],
      },
    ];
  },
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
