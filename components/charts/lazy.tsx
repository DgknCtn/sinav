"use client";

import dynamic from "next/dynamic";

function ChartPlaceholder() {
  return <div aria-hidden className="h-[220px] animate-pulse rounded-lg bg-muted sm:h-[260px]" />;
}

/**
 * Recharts yalnızca grafik içeren ekranda indirilir. Menü bağlantıları sayfaları önceden
 * yüklediğinde grafik kütüphanesi (~110 KB) grafiksiz sayfalara gitmez.
 */
export const LazyNetTrendChart = dynamic(() => import("./net-trend-chart").then((m) => m.NetTrendChart), {
  loading: ChartPlaceholder,
});

export const LazyDybBarChart = dynamic(() => import("./dyb-bar-chart").then((m) => m.DybBarChart), {
  loading: ChartPlaceholder,
});

export const LazyDeltaBarChart = dynamic(() => import("./delta-bar-chart").then((m) => m.DeltaBarChart), {
  loading: ChartPlaceholder,
});
