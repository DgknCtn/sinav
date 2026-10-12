-- AYT ders kataloğu (ÖSYM test yapısı) ve puan satırlarının tamamı için alan.

insert into public.subjects (code, exam_type, name, parent_code, is_group, default_question_count, sort_order) values
  ('AYT_TDE_SOS1', 'AYT', 'Türk Dili ve Edebiyatı-Sosyal Bilimler 1', null, true, 40, 110),
  ('AYT_EDB',  'AYT', 'Türk Dili ve Edebiyatı', 'AYT_TDE_SOS1', false, 24, 111),
  ('AYT_TAR1', 'AYT', 'Tarih-1',                'AYT_TDE_SOS1', false, 10, 112),
  ('AYT_COG1', 'AYT', 'Coğrafya-1',             'AYT_TDE_SOS1', false,  6, 113),
  ('AYT_SOS2', 'AYT', 'Sosyal Bilimler 2',      null,           true,  40, 120),
  ('AYT_TAR2', 'AYT', 'Tarih-2',                'AYT_SOS2',     false, 11, 121),
  ('AYT_COG2', 'AYT', 'Coğrafya-2',             'AYT_SOS2',     false, 11, 122),
  ('AYT_FEL',  'AYT', 'Felsefe Grubu',          'AYT_SOS2',     false, 12, 123),
  ('AYT_DIN',  'AYT', 'Din Kültürü',            'AYT_SOS2',     false,  6, 124),
  ('AYT_MAT',  'AYT', 'Matematik',              null,           true,  40, 130),
  ('AYT_MAT_M','AYT', 'Matematik',              'AYT_MAT',      false, 30, 131),
  ('AYT_GEO',  'AYT', 'Geometri',               'AYT_MAT',      false, 10, 132),
  ('AYT_FEN',  'AYT', 'Fen Bilimleri',          null,           true,  40, 140),
  ('AYT_FIZ',  'AYT', 'Fizik',                  'AYT_FEN',      false, 14, 141),
  ('AYT_KIM',  'AYT', 'Kimya',                  'AYT_FEN',      false, 13, 142),
  ('AYT_BIO',  'AYT', 'Biyoloji',               'AYT_FEN',      false, 13, 143)
on conflict (code) do nothing;

-- PDF'deki tüm puan türü satırları (AYT raporlarında SAY/EA/SÖZ birlikte gelebilir)
alter table public.exams add column score_details jsonb;
