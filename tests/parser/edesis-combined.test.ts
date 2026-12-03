import { describe, expect, it } from "vitest";
import { parseEdesisPages } from "@/lib/parser/edesis";
import type { PageText, TextItem } from "@/lib/parser/pdf-text";

/*
 * Sentetik sayfalar: gerçek Edesis karnelerinin metin katmanındaki konumlar taklit edilir,
 * sayılar ve adlar uydurmadır (gerçek öğrenci verisi repoya girmez).
 */
// Karakter başına ~3,6 pt: gerçek karnelerdeki hücre aralıkları korunur (yapışık hücre birleşir)
const t = (x: number, y: number, str: string): TextItem => ({ x, y, w: str.length * 3.6, str });
const page = (n: number, items: TextItem[]): PageText => ({ page: n, width: 595, height: 842, items });

/** Birleşik "TYT DERS ANALİZİ | AYT DERS ANALİZİ" karnesi (SAY öğrencisi). */
function combinedReport(): PageText[] {
  const p1 = [
    t(200, 47, "DEMO KURS"),
    t(188, 64, "Ad Soyad"), t(260, 64, "Deneme Öğrenci"), t(456, 64, "Numara"), t(535, 64, "123"),
    t(188, 84, "Sınav Adı"), t(260, 84, "AYT: DEMO AYT-1"), t(340, 84, "TYT: DEMO TYT-1"), t(456, 84, "Kitapçık"), t(540, 84, "A"),
    t(188, 105, "Sınav Tarihi"), t(260, 105, "02.03.2026"), t(456, 105, "Sınıf"), t(520, 105, "12-SAY"),
    t(129, 130, "TYT DERS ANALİZİ"), t(409, 130, "AYT DERS ANALİZİ"),
    t(123, 141, "DERS"), t(165, 141, "SORU DOĞRU YANLIŞ BOŞ"), t(260, 141, "NET"), t(281, 141, "ORT"),
    t(403, 141, "DERS"), t(445, 141, "SORU DOĞRU YANLIŞ BOŞ"), t(540, 141, "NET"), t(561, 141, "ORT"),
    // Sol (TYT) sütun: AYT içe aktarmasında yok sayılır
    t(111, 153, "TYT-TÜRKÇE"), t(171, 153, "40"), t(196, 153, "30"), t(225, 153, "6"), t(246, 153, "4"), t(258, 153, "28,50 24,10"),
    // Sağ (AYT) sütun
    t(403, 153, "MATEMATİK"), t(451, 153, "30"), t(476, 153, "15"), t(505, 153, "5"), t(524, 153, "10"), t(538, 153, "13,75"), t(562, 153, "9,10"),
    t(403, 165, "GEOMETRİ"), t(451, 165, "10"), t(478, 165, "4"), t(505, 165, "2"), t(524, 165, "4"), t(540, 165, "3,50"), t(562, 165, "2,80"),
    // İki satıra bölünmüş grup adı, değerler aradaki satırda; NET ve ORT tek hücrede
    t(391, 176, "AYT-"),
    t(451, 181, "40"), t(476, 181, "19"), t(505, 181, "7"), t(524, 181, "14"), t(538, 181, "17,25 11,90"),
    t(391, 186, "MATEMATİK"),
    t(403, 197, "FİZİK"), t(451, 197, "14"), t(478, 197, "5"), t(505, 197, "3"), t(526, 197, "6"), t(540, 197, "4,25"), t(562, 197, "2,70"),
    t(403, 209, "KİMYA"), t(451, 209, "13"), t(478, 209, "4"), t(505, 209, "4"), t(526, 209, "5"), t(540, 209, "3,00"), t(562, 209, "2,10"),
    // Boş hücre (yanlış yok) ve negatif olmayan net
    t(403, 220, "BİYOLOJİ"), t(451, 220, "13"), t(478, 220, "6"), t(526, 220, "7"), t(540, 220, "6,00"), t(562, 220, "2,90"),
    t(391, 230, "AYT-FEN"),
    t(451, 236, "40"), t(478, 236, "15"), t(503, 236, "7"), t(524, 236, "18"), t(540, 236, "13,25"), t(562, 236, "7,70"),
    t(391, 242, "BİLİMLERİ"),
    t(359, 253, "TOPLAM"), t(451, 253, "80"), t(476, 253, "34"), t(503, 253, "14"), t(524, 253, "32"), t(538, 253, "30,50 19,60"),
    t(79, 341, "TOPLAM"), t(169, 341, "120"), t(196, 341, "70"), t(223, 341, "20"), t(244, 341, "30"), t(258, 341, "65,00 50,00"),
    t(256, 358, "PUAN VE SIRALAMALAR"),
    t(47, 370, "PUAN TÜRÜ"), t(132, 370, "PUAN"), t(185, 370, "GENEL"), t(241, 370, "KURUM"), t(299, 370, "SUBE"), t(342, 370, "SİNİF"), t(392, 370, "OSYM24"), t(459, 370, "OSYM25"),
    t(61, 381, "TYT"), t(130, 381, "330,00"), t(185, 381, "20.000"), t(250, 381, "40"), t(303, 381, "30"), t(348, 381, "5"), t(392, 381, "200.000"), t(460, 381, "190.000"),
    t(61, 393, "SAY"), t(130, 393, "280,00"), t(187, 393, "6.000"), t(250, 393, "90"), t(303, 393, "45"), t(348, 393, "4"), t(392, 393, "210.000"), t(460, 393, "200.000"),
    t(63, 405, "EA"), t(130, 405, "250,00"), t(187, 405, "5.000"), t(248, 405, "100"), t(303, 405, "50"), t(348, 405, "3"), t(392, 405, "300.000"), t(460, 405, "290.000"),
    t(60, 416, "SÖZ"), t(130, 416, "210,00"), t(187, 416, "6.500"), t(248, 416, "130"), t(303, 416, "60"), t(348, 416, "5"), t(392, 416, "700.000"), t(460, 416, "690.000"),
    t(62, 428, "KATILIMCI SAYILARI"), t(186, 428, "60000"), t(248, 428, "180"), t(301, 428, "180"), t(346, 428, "12"),
    t(250, 444, "SON 2 SINAVIN SONUÇLARI"),
    t(28, 545, "NO"), t(62, 545, "TARİHİ"), t(176, 545, "SINAV ADI"), t(291, 545, "EDE-SOS"), t(336, 545, "SOS-2"), t(375, 545, "AYT-MAT"), t(425, 545, "AYT-FEN"), t(470, 545, "T.NET"), t(524, 545, "SIR/KAT"),
    t(32, 557, "1"), t(62, 557, "02.03.2026"), t(110, 557, "DEMO AYT-1(DEMO AYT-1)"), t(296, 557, "0,00"), t(338, 557, "0,00"), t(379, 557, "17,25"), t(430, 557, "13,25"), t(472, 557, "30,50"), t(519, 557, "6.000/18.000"),
    // Edesis aynı sınavı ikinci kez listeleyebiliyor
    t(32, 568, "2"), t(62, 568, "02.03.2026"), t(110, 568, "DEMO AYT-1(DEMO AYT-1)"), t(296, 568, "0,00"), t(338, 568, "0,00"), t(379, 568, "17,25"), t(430, 568, "13,25"), t(472, 568, "30,50"), t(519, 568, "6.000/18.000"),
  ];
  const p2 = [
    t(272, 37, "KONU ANALİZİ"),
    t(30, 68, "No"), t(76, 68, "Konu"), t(129, 68, "DC"), t(144, 68, "ÖC"), t(160, 68, "SO"), t(178, 68, "ÇZM"),
    t(216, 68, "No"), t(261, 68, "Konu"), t(314, 68, "DC"), t(329, 68, "ÖC"), t(345, 68, "SO"), t(363, 68, "ÇZM"),
    t(401, 68, "No"), t(447, 68, "Konu"), t(499, 68, "DC"), t(515, 68, "ÖC"), t(530, 68, "SO"), t(548, 68, "ÇZM"),
    // 1. sütun: öğrencinin girmediği test (SAY öğrencisinde Edebiyat) → içe aktarılmamalı
    t(28, 79, "Edebiyat (EDE-SOS)"),
    t(33, 90, "1"), t(43, 90, "Şiir"), t(131, 90, "E"),
    // 2. sütun: Matematik bölümü başlar
    t(213, 79, "Matematik (AYT-MAT)"),
    t(216, 90, "1"), t(229, 90, "Türev"), t(316, 90, "A"), t(331, 90, "A"), t(347, 90, "+"),
    t(216, 101, "2"), t(229, 101, "İntegral"), t(316, 101, "B"), t(331, 101, "C"), t(347, 101, "-"),
    // İptal edilen soru: cevap yok, herkes için doğru sayılır
    t(216, 112, "3"), t(285, 112, "İPTAL"),
    // 3. sütun: başlıksız devam eden Matematik sorusu, sonra Geometri ve Fizik bölümleri
    t(402, 79, "30"), t(414, 79, "Limit"), t(502, 79, "C"),
    t(398, 90, "Geometri (AYT-MAT)"),
    t(402, 101, "31"), t(414, 101, "Çember"), t(501, 101, "D"), t(517, 101, "D"), t(532, 101, "+"),
    t(398, 112, "Fizik (AYT-FEN)"),
    t(402, 123, "1"), t(414, 123, "Vektörler"), t(501, 123, "B"), t(517, 123, "B"), t(532, 123, "+"),
  ];
  return [page(1, p1), page(2, p2)];
}

describe("birleşik TYT + AYT karnesi", () => {
  const r = parseEdesisPages(combinedReport());
  const d = r.draft;
  const subject = (code: string) => d.subjects.find((s) => s.subject_code === code);

  it("AYT sınavı olarak tanınır; ad 'AYT:' öneki olmadan", () => {
    expect(r.template).toBe("edesis-tyt-ayt-v1");
    expect(d.exam.exam_type).toBe("AYT");
    expect(d.exam.exam_name).toBe("DEMO AYT-1");
    expect(d.exam.exam_date).toBe("2026-03-02");
    expect(r.warnings).toEqual([]);
  });

  it("yalnızca AYT sütunu okunur; sütunlar değer konumlarından çıkarılır", () => {
    expect(d.subjects.map((s) => s.subject_code)).toEqual(["AYT_MAT_M", "AYT_GEO", "AYT_MAT", "AYT_FIZ", "AYT_KIM", "AYT_BIO", "AYT_FEN"]);
    expect(subject("AYT_MAT_M")).toMatchObject({ question_count: 30, correct_count: 15, incorrect_count: 5, blank_count: 10, net: 13.75, reference_avg: 9.1 });
    // Boş hücre: D + Y + B = soru kuralıyla 0
    expect(subject("AYT_BIO")).toMatchObject({ correct_count: 6, incorrect_count: 0, blank_count: 7, net: 6 });
  });

  it("iki satıra bölünmüş grup adı ve tek hücredeki NET/ORT", () => {
    expect(subject("AYT_MAT")).toMatchObject({ is_group_total: true, source_subject_name: "AYT-MATEMATİK", net: 17.25, reference_avg: 11.9 });
    expect(subject("AYT_FEN")).toMatchObject({ is_group_total: true, source_subject_name: "AYT-FEN BİLİMLERİ", net: 13.25 });
    expect(subject("AYT_GEO")?.parent_subject_code).toBe("AYT_MAT");
    expect(d.exam).toMatchObject({ question_count: 80, correct_count: 34, incorrect_count: 14, blank_count: 32, total_net: 30.5 });
  });

  it("puan türü girilen testlerden (SAY); TYT puan satırı AYT sınavına alınmaz", () => {
    expect(d.exam.score_type).toBe("SAY");
    expect(d.scores.map((s) => s.score_type)).toEqual(["SAY", "EA", "SÖZ"]);
    expect(d.exam).toMatchObject({ score: 280, rank_general: 6000, participants_general: 60000 });
    expect(d.exam.osym_equivalent_ranks).toEqual({ "2024": 210000, "2025": 200000 });
  });

  it("geçmiş tablosunun AYT sütunları başlıktan eşleşir", () => {
    expect(d.history[0].subject_nets).toEqual({ AYT_TDE_SOS1: 0, AYT_SOS2: 0, AYT_MAT: 17.25, AYT_FEN: 13.25 });
    expect(d.history[0]).toMatchObject({ total_net: 30.5, rank_general: 6000, participants_general: 18000, is_current: true });
    // Aynı sınavın tekrarlanan satırı da "bu sınav": özet kayıt olarak önerilmez
    expect(d.history.map((h) => h.is_current)).toEqual([true, true]);
  });

  it("konu bölümü sütun sonunda bitmez; girilmeyen testin soruları alınmaz", () => {
    const q = d.questions.map((x) => `${x.subject_code}#${x.question_no}:${x.outcome}`);
    expect(q).toEqual(["AYT_MAT_M#1:correct", "AYT_MAT_M#2:wrong", "AYT_MAT_M#3:correct", "AYT_MAT_M#30:blank", "AYT_GEO#31:correct", "AYT_FIZ#1:correct"]);
  });

  it("iptal edilen soru doğru sayılır ama konu olarak alınmaz", () => {
    const cancelled = d.questions.find((x) => x.subject_code === "AYT_MAT_M" && x.question_no === 3);
    expect(cancelled).toMatchObject({ outcome: "correct", topic_name: null, source_topic_label: "İPTAL" });
  });
});

describe("başlık", () => {
  it("iki satıra bölünüp etiketin üstünden başlayan sınav adı okunur", () => {
    const r = parseEdesisPages([
      page(1, [
        t(200, 47, "DEMO KURS"),
        t(261, 88, "ÇOK UZUN ADLI İLK PROVA TYT-1(ÇOK UZUN ADLI İLK PROVA"),
        t(189, 93, "Sınav Adı"), t(457, 93, "Kitapçık"), t(540, 93, "B"),
        t(261, 98, "TYT-1)"),
        t(189, 112, "Sınav Tarihi"), t(261, 112, "27.11.2026"),
        t(260, 130, "DERS ANALİZİ"),
        t(100, 141, "DERS"), t(170, 141, "SORU"), t(200, 141, "DOĞRU"), t(230, 141, "YANLIŞ"), t(260, 141, "BOŞ"), t(290, 141, "NET"),
        t(90, 153, "TYT-TÜRKÇE"), t(172, 153, "40"), t(202, 153, "30"), t(232, 153, "6"), t(262, 153, "4"), t(290, 153, "28,50"),
        t(90, 165, "TOPLAM"), t(172, 165, "40"), t(202, 165, "30"), t(232, 165, "6"), t(262, 165, "4"), t(290, 165, "28,50"),
      ]),
    ]);
    expect(r.draft.exam.exam_name).toBe("ÇOK UZUN ADLI İLK PROVA TYT-1");
    expect(r.draft.exam.booklet).toBe("B");
    expect(r.draft.exam.exam_date).toBe("2026-11-27");
  });
});
