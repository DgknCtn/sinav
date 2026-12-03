/**
 * iCalendar (RFC 5545) üretimi: telefon takvimlerinin abone olduğu deneme takvimi.
 * Saf fonksiyonlar; yalnızca tarih, tür ve ad yazılır (sonuç ve öğrenci adı yazılmaz).
 */
export type CalendarEvent = {
  id: string;
  exam_date: string; // YYYY-MM-DD
  exam_type: "TYT" | "AYT";
  name: string;
  /** "HH:MM" ya da "HH:MM:SS", Türkiye saati; yoksa tüm gün */
  start_time: string | null;
  note: string | null;
  updated_at: string;
};

/** ÖSYM oturum süreleri (dk): takvimde etkinlik uzunluğu */
const DURATION_MIN = { TYT: 165, AYT: 180 } as const;
/** Türkiye 2016'dan beri sabit UTC+3 (yaz saati yok) */
const ISTANBUL_OFFSET_MIN = 180;

/** TEXT değerlerinde \\ ; , ve satır sonu kaçışlanır. */
export function escapeText(s: string): string {
  return s.replace(/\\/g, "\\\\").replace(/;/g, "\;").replace(/,/g, "\\,").replace(/\r?\n/g, "\\n");
}

/** 75 baytı aşan satır katlanır (devam satırı tek boşlukla başlar); çok baytlı karakter bölünmez. */
export function foldLine(line: string): string {
  const enc = new TextEncoder();
  const parts: string[] = [];
  let current = "";
  let bytes = 0;
  for (const ch of line) {
    const len = enc.encode(ch).length;
    const limit = parts.length === 0 ? 75 : 74; // devam satırındaki boşluk da sayılır
    if (bytes + len > limit) {
      parts.push(current);
      current = "";
      bytes = 0;
    }
    current += ch;
    bytes += len;
  }
  parts.push(current);
  return parts.join("\r\n ");
}

const compactDate = (iso: string) => iso.slice(0, 10).replace(/-/g, "");

/** UTC zaman damgası: 20261205T063000Z */
function utcStamp(d: Date): string {
  return d.toISOString().replace(/[-:]/g, "").replace(/\.\d{3}/, "");
}

/** Türkiye saatindeki tarih + saat → UTC Date */
export function istanbulToUtc(date: string, time: string): Date {
  const [h, m] = time.split(":").map(Number);
  const local = Date.UTC(+date.slice(0, 4), +date.slice(5, 7) - 1, +date.slice(8, 10), h, m);
  return new Date(local - ISTANBUL_OFFSET_MIN * 60_000);
}

function addDaysIso(iso: string, days: number) {
  const d = new Date(`${iso.slice(0, 10)}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function buildCalendar(opts: {
  events: CalendarEvent[];
  yks: { date: string; estimated: boolean } | null;
  now?: Date;
  appUrl: string;
}): string {
  const now = opts.now ?? new Date();
  const lines: string[] = [
    "BEGIN:VCALENDAR",
    "VERSION:2.0",
    "PRODID:-//Sinav Takip//Deneme Takvimi//TR",
    "CALSCALE:GREGORIAN",
    "METHOD:PUBLISH",
    "X-WR-CALNAME:Sınav Takip – Denemeler",
    "X-WR-TIMEZONE:Europe/Istanbul",
    // Takvim uygulamaları bu aralıkla yeniden çeker
    "REFRESH-INTERVAL;VALUE=DURATION:PT6H",
    "X-PUBLISHED-TTL:PT6H",
  ];

  const event = (uid: string, stamp: Date, timing: string[], summary: string, description: string, alarm: string) => {
    lines.push(
      "BEGIN:VEVENT",
      `UID:${uid}`,
      `DTSTAMP:${utcStamp(stamp)}`,
      ...timing,
      `SUMMARY:${escapeText(summary)}`,
      `DESCRIPTION:${escapeText(description)}`,
      "TRANSP:OPAQUE",
      "BEGIN:VALARM",
      "ACTION:DISPLAY",
      `DESCRIPTION:${escapeText(summary)}`,
      `TRIGGER:${alarm}`,
      "END:VALARM",
      "END:VEVENT",
    );
  };

  for (const e of opts.events) {
    const timing = e.start_time
      ? (() => {
          const start = istanbulToUtc(e.exam_date, e.start_time);
          const end = new Date(start.getTime() + DURATION_MIN[e.exam_type] * 60_000);
          return [`DTSTART:${utcStamp(start)}`, `DTEND:${utcStamp(end)}`];
        })()
      : [`DTSTART;VALUE=DATE:${compactDate(e.exam_date)}`, `DTEND;VALUE=DATE:${compactDate(addDaysIso(e.exam_date, 1))}`];
    const description = [e.note?.trim(), `Sonucu eklemek için: ${opts.appUrl}/import`].filter(Boolean).join("\n");
    // Saatliyse 12 saat, tüm günse bir önceki akşam 20.00 (Türkiye) hatırlatma
    event(`${e.id}@sinav-takip`, new Date(e.updated_at), timing, `${e.exam_type} denemesi · ${e.name.trim()}`, description, e.start_time ? "-PT12H" : "-PT7H");
  }

  if (opts.yks) {
    event(
      `yks-${opts.yks.date}@sinav-takip`,
      now,
      [`DTSTART;VALUE=DATE:${compactDate(opts.yks.date)}`, `DTEND;VALUE=DATE:${compactDate(addDaysIso(opts.yks.date, 2))}`],
      opts.yks.estimated ? "YKS (tahmini tarih)" : "YKS",
      "ÖSYM takvimi açıklanınca uygulamadaki Ayarlar'dan tarihi güncelleyin.",
      "-P7D",
    );
  }

  lines.push("END:VCALENDAR");
  return lines.map(foldLine).join("\r\n") + "\r\n";
}
