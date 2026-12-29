-- ============================================================================
-- SIM-YANMED & Penunjang RSUD Rengasdengklok
-- Migrasi Modul Radiologi: Survey Identifikasi Pasien (INM-03)
-- ============================================================================
-- Catatan:
--   * Tarif 260 tindakan Perda Kab. Karawang No. 6 Tahun 2025 disimpan di dalam
--     kolom JSONB `master_data.atribut` (`tarifRp`, `kelompokTarif`) sehingga
--     TIDAK memerlukan perubahan struktur tabel `master_data`.
--   * Skrip ini idempoten dan aman dijalankan ulang di Supabase SQL Editor.
-- ============================================================================

CREATE TABLE IF NOT EXISTS public.rad_survey_identifikasi (
  id_observasi TEXT PRIMARY KEY,
  tanggal_observasi DATE NOT NULL,
  jam_observasi TEXT NOT NULL DEFAULT '08:00',
  periode_bulan TEXT NOT NULL,
  tahun INTEGER NOT NULL,
  no_rm TEXT NOT NULL DEFAULT '',
  nama_pasien TEXT NOT NULL DEFAULT '',
  nama_petugas TEXT NOT NULL,
  profesi_petugas TEXT NOT NULL DEFAULT 'Petugas Radiologi',
  unit_ruangan TEXT NOT NULL DEFAULT 'Radiologi',
  momen_identifikasi TEXT NOT NULL DEFAULT 'Sebelum Pemeriksaan Pasien',
  tanya_nama BOOLEAN NOT NULL DEFAULT FALSE,
  tanya_tgl_lahir BOOLEAN NOT NULL DEFAULT FALSE,
  metode_verbal BOOLEAN NOT NULL DEFAULT FALSE,
  metode_visual BOOLEAN NOT NULL DEFAULT FALSE,
  catatan_verbal_visual TEXT NOT NULL DEFAULT 'Tidak Dilakukan',
  status_kepatuhan TEXT NOT NULL DEFAULT 'Tidak Patuh',
  keterangan_tambahan TEXT NOT NULL DEFAULT '',
  observer_name TEXT NOT NULL DEFAULT '',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE INDEX IF NOT EXISTS idx_rad_survey_tanggal
  ON public.rad_survey_identifikasi (tanggal_observasi DESC);

CREATE INDEX IF NOT EXISTS idx_rad_survey_periode
  ON public.rad_survey_identifikasi (periode_bulan);

ALTER TABLE public.rad_survey_identifikasi ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "rad_survey_auth_read" ON public.rad_survey_identifikasi;
CREATE POLICY "rad_survey_auth_read"
  ON public.rad_survey_identifikasi
  FOR SELECT
  TO authenticated
  USING (TRUE);

DROP POLICY IF EXISTS "rad_survey_auth_write" ON public.rad_survey_identifikasi;
CREATE POLICY "rad_survey_auth_write"
  ON public.rad_survey_identifikasi
  FOR ALL
  TO authenticated
  USING (TRUE)
  WITH CHECK (TRUE);
