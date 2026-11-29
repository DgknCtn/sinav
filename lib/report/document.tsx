import "server-only";
import path from "node:path";
import { Circle, Document, Font, Line, Page, Polyline, StyleSheet, Svg, Text, View } from "@react-pdf/renderer";
import { formatDate, formatInt, formatNet, formatSigned } from "@/lib/domain/numbers";
import type { ReportModel, TypeSection } from "./data";

const FONT_DIR = path.join(process.cwd(), "lib/report/fonts");
Font.register({
  family: "Geist",
  fonts: [
    { src: path.join(FONT_DIR, "Geist-Regular.ttf"), fontWeight: 400 },
    { src: path.join(FONT_DIR, "Geist-Medium.ttf"), fontWeight: 500 },
    { src: path.join(FONT_DIR, "Geist-SemiBold.ttf"), fontWeight: 600 },
    { src: path.join(FONT_DIR, "Geist-Bold.ttf"), fontWeight: 700 },
  ],
});
// Türkçe sözcükler İngilizce kurallarla hecelenmesin
Font.registerHyphenationCallback((word) => [word]);

const C = {
  ink: "#1d2030",
  muted: "#666b80",
  line: "#e3e5ee",
  soft: "#f4f5fa",
  brand: "#4747c9",
  series: "#2a78d6",
  good: "#1f7a4d",
  bad: "#b3261e",
};

const s = StyleSheet.create({
  page: { fontFamily: "Geist", fontSize: 9.5, color: C.ink, padding: 36, paddingBottom: 48 },
  // Satır yüksekliği sayfaya değil gövdeye verilir: @react-pdf'te lineHeight miras alan
  // `render` metni (sayfa numaralı alt bilgi) hiç çizilmiyor.
  body: { lineHeight: 1.35 },
  header: { flexDirection: "row", justifyContent: "space-between", alignItems: "flex-start", marginBottom: 18 },
  brand: { fontSize: 9, color: C.brand, fontWeight: 600, letterSpacing: 0.4 },
  title: { fontSize: 20, fontWeight: 700, marginTop: 4, lineHeight: 1.2 },
  meta: { color: C.muted, marginTop: 4 },
  badge: { backgroundColor: C.soft, borderRadius: 8, paddingVertical: 8, paddingHorizontal: 12, alignItems: "flex-end" },
  badgeBig: { fontSize: 18, fontWeight: 700, color: C.brand, lineHeight: 1.2, marginVertical: 2 },
  h2: { fontSize: 12, fontWeight: 600, marginBottom: 8, marginTop: 14, lineHeight: 1.2 },
  row: { flexDirection: "row" },
  kpis: { flexDirection: "row", gap: 8, marginBottom: 8 },
  kpi: { flex: 1, borderWidth: 1, borderColor: C.line, borderRadius: 8, padding: 8 },
  kpiLabel: { color: C.muted, fontSize: 8 },
  kpiValue: { fontSize: 15, fontWeight: 600, marginTop: 3, marginBottom: 2, lineHeight: 1.2 },
  table: { borderWidth: 1, borderColor: C.line, borderRadius: 6 },
  tr: { flexDirection: "row", borderBottomWidth: 1, borderBottomColor: C.line, paddingVertical: 4, paddingHorizontal: 6 },
  th: { color: C.muted, fontSize: 8, fontWeight: 500 },
  right: { textAlign: "right" },
  item: { marginBottom: 6 },
  small: { fontSize: 8, color: C.muted },
  footer: { position: "absolute", bottom: 18, left: 36, right: 36, borderTopWidth: 1, borderTopColor: C.line, paddingTop: 5 },
  footerText: { fontSize: 7.5, color: C.muted },
});

function TrendChart({ section }: { section: TypeSection }) {
  const w = 523;
  const h = 110;
  const pad = { l: 26, r: 8, t: 8, b: 16 };
  const pts = section.points;
  if (pts.length < 2) return null;
  const max = Math.ceil(Math.max(...pts.map((p) => p.net)) / 10) * 10 || 10;
  const x = (i: number) => pad.l + (i * (w - pad.l - pad.r)) / (pts.length - 1);
  const y = (v: number) => pad.t + (1 - v / max) * (h - pad.t - pad.b);
  const ticks = [0, max / 2, max];
  return (
    <View style={{ marginBottom: 6 }}>
      <Svg width={w} height={h}>
        {ticks.map((t) => (
          <Line key={t} x1={pad.l} x2={w - pad.r} y1={y(t)} y2={y(t)} stroke={C.line} strokeWidth={0.75} />
        ))}
        <Polyline points={pts.map((p, i) => `${x(i)},${y(p.net)}`).join(" ")} stroke={C.series} strokeWidth={1.75} fill="none" />
        {pts.map((p, i) => (
          <Circle key={i} cx={x(i)} cy={y(p.net)} r={2.4} fill={C.series} />
        ))}
      </Svg>
      {/* Eksen etiketleri: Svg Text Türkçe karakterde tutarsız olduğu için normal metin */}
      <View style={{ position: "absolute", left: 0, top: 0, height: h - pad.b + 4, justifyContent: "space-between" }}>
        {[...ticks].reverse().map((t) => (
          <Text key={t} style={{ fontSize: 7, color: C.muted, width: pad.l - 4, textAlign: "right" }}>
            {t}
          </Text>
        ))}
      </View>
      <View style={[s.row, { justifyContent: "space-between", paddingLeft: pad.l, paddingRight: pad.r }]}>
        <Text style={s.small}>{formatDate(pts[0].date)}</Text>
        <Text style={s.small}>{formatDate(pts.at(-1)!.date)}</Text>
      </View>
    </View>
  );
}

function Kpi({ label, value, sub }: { label: string; value: string; sub?: string }) {
  return (
    <View style={s.kpi}>
      <Text style={s.kpiLabel}>{label}</Text>
      <Text style={s.kpiValue}>{value}</Text>
      {sub ? <Text style={s.small}>{sub}</Text> : null}
    </View>
  );
}

function Change({ v }: { v: number | null }) {
  if (v == null) return <Text>—</Text>;
  return <Text style={{ color: v > 0 ? C.good : v < 0 ? C.bad : C.muted }}>{formatSigned(v)}</Text>;
}

export function ParentReport({ m }: { m: ReportModel }) {
  return (
    <Document title={`${m.studentName} — Gelişim raporu`} author="Sınav Takip" language="tr">
      <Page size="A4" style={s.page}>
        <View style={s.body}>
          <View style={s.header}>
            <View>
              <Text style={s.brand}>SINAV TAKİP · GELİŞİM RAPORU</Text>
              <Text style={s.title}>{m.studentName}</Text>
              <Text style={s.meta}>
                {formatDate(m.from)} – {formatDate(m.to)} dönemi · Oluşturulma {formatDate(m.generated)}
              </Text>
            </View>
            <View style={s.badge}>
              <Text style={s.kpiLabel}>YKS&apos;ye kalan</Text>
              <Text style={s.badgeBig}>{m.yks.days} gün</Text>
              <Text style={s.small}>
                {formatDate(m.yks.date)}
                {m.yks.estimated ? " (tahmini)" : ""}
              </Text>
            </View>
          </View>

          {m.sections.length === 0 ? <Text>Bu dönemde kayıtlı deneme yok.</Text> : null}
          {m.sections.map((sec) => (
            <View key={sec.type} wrap={false}>
              <Text style={s.h2}>
                {sec.type} · {sec.count} deneme
              </Text>
              <View style={s.kpis}>
                <Kpi label="Son net" value={formatNet(sec.latest)} />
                <Kpi label="Son 3 ortalaması" value={formatNet(sec.average)} />
                <Kpi label="En yüksek" value={formatNet(sec.best)} />
                <Kpi label="Dönem içi değişim" value={sec.change == null ? "—" : formatSigned(sec.change)} sub="ilk → son deneme" />
              </View>
              <TrendChart section={sec} />
              {sec.subjects.length ? (
                <View style={s.table}>
                  <View style={s.tr}>
                    <Text style={[s.th, { flex: 3 }]}>Test</Text>
                    <Text style={[s.th, s.right, { flex: 1 }]}>Soru</Text>
                    <Text style={[s.th, s.right, { flex: 1 }]}>Son net</Text>
                    <Text style={[s.th, s.right, { flex: 1 }]}>Ortalama</Text>
                  </View>
                  {sec.subjects.map((x) => (
                    <View key={x.name} style={s.tr}>
                      <Text style={{ flex: 3 }}>{x.name}</Text>
                      <Text style={[s.right, { flex: 1 }]}>{x.questions}</Text>
                      <Text style={[s.right, { flex: 1 }]}>{formatNet(x.latest)}</Text>
                      <Text style={[s.right, { flex: 1 }]}>{formatNet(x.average)}</Text>
                    </View>
                  ))}
                </View>
              ) : null}
            </View>
          ))}

          {m.exams.length ? (
            <View wrap={false}>
              <Text style={s.h2}>Denemeler</Text>
              <View style={s.table}>
                <View style={s.tr}>
                  <Text style={[s.th, { flex: 1.2 }]}>Tarih</Text>
                  <Text style={[s.th, { flex: 3 }]}>Deneme</Text>
                  <Text style={[s.th, { flex: 0.8 }]}>Tür</Text>
                  <Text style={[s.th, s.right, { flex: 1 }]}>Net</Text>
                  <Text style={[s.th, s.right, { flex: 1.6 }]}>Genel sıralama</Text>
                </View>
                {m.exams.map((e, i) => (
                  <View key={i} style={s.tr}>
                    <Text style={{ flex: 1.2 }}>{formatDate(e.date)}</Text>
                    <Text style={{ flex: 3 }}>{e.name}</Text>
                    <Text style={{ flex: 0.8 }}>{e.type}</Text>
                    <Text style={[s.right, { flex: 1 }]}>{formatNet(e.net)}</Text>
                    <Text style={[s.right, { flex: 1.6 }]}>{e.rank ? `${formatInt(e.rank)} / ${formatInt(e.participants)}` : "—"}</Text>
                  </View>
                ))}
              </View>
            </View>
          ) : null}

          {m.insights.length ? (
            <View wrap={false}>
              <Text style={s.h2}>Öne çıkanlar</Text>
              {m.insights.map((i) => (
                <View key={i.id} style={s.item}>
                  <Text style={{ fontWeight: 600, color: i.tone === "warning" ? C.bad : i.tone === "positive" ? C.good : C.ink }}>{i.title}</Text>
                  <Text style={s.small}>{i.detail}</Text>
                </View>
              ))}
            </View>
          ) : null}

          {m.focus.length ? (
            <View wrap={false}>
              <Text style={s.h2}>Öncelikli konular</Text>
              {m.focus.map((f, i) => (
                <View key={i} style={s.item}>
                  <Text style={{ fontWeight: 600 }}>
                    {i + 1}. {f.topic} <Text style={{ fontWeight: 400, color: C.muted }}>· {f.subject}</Text>
                  </Text>
                  <Text style={s.small}>{f.reason}</Text>
                </View>
              ))}
            </View>
          ) : null}

          {m.goals.length || m.targets.length || m.plan.total ? (
            <View wrap={false}>
              <Text style={s.h2}>Hedefler ve çalışma düzeni</Text>
              {m.goals.map((g, i) => (
                <View key={i} style={s.item}>
                  <Text style={{ fontWeight: 600 }}>{g.title}</Text>
                  <Text>
                    Hedef sıralama {formatInt(g.target)} · tahmini ÖSYM eşdeğeri {formatInt(g.current)}
                    {g.distance != null ? (g.distance <= 0 ? " · hedef aralığında" : ` · ${formatInt(g.distance)} sıra iyileşme gerekiyor`) : ""}
                  </Text>
                  <Text style={s.small}>{g.note}</Text>
                </View>
              ))}
              {m.targets.map((t, i) => (
                <View key={`t${i}`} style={[s.row, { justifyContent: "space-between", marginBottom: 3 }]}>
                  <Text>
                    {t.subject} hedefi {formatNet(t.target)} net{t.due ? ` (${formatDate(t.due)})` : ""}
                  </Text>
                  <Text style={{ fontWeight: 600 }}>
                    şu an {formatNet(t.current)} <Change v={t.current == null ? null : t.current - t.target} />
                  </Text>
                </View>
              ))}
              {m.plan.total ? (
                <Text style={{ marginTop: 4 }}>
                  Son {m.plan.weeks} haftanın çalışma planı: {m.plan.total} görevden {m.plan.done} tanesi tamamlandı (%{m.plan.rate}).
                </Text>
              ) : null}
            </View>
          ) : null}
        </View>

        <Text
          fixed
          style={[s.footer, s.footerText]}
          render={({ pageNumber, totalPages }) =>
            `Deneme sonuçları yayın kuruluşlarına aittir; ÖSYM eşdeğerleri tahminidir ve kesin yerleştirme sonucu değildir.   ·   Sayfa ${pageNumber}/${totalPages}`
          }
        />
      </Page>
    </Document>
  );
}
