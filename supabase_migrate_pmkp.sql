-- Migrasi Tabel Menu Mutu PMKP (Pedoman PMKP RSUD Rengasdengklok Tahun 2025)
-- Jalankan di SQL Editor Supabase untuk sinkronisasi lintas perangkat penuh.
-- Sebelum skrip ini dijalankan, aplikasi tetap berjalan normal dengan penyimpanan lokal sementara.

CREATE TABLE IF NOT EXISTS public.pmkp_entries (
  id TEXT PRIMARY KEY,
  indicator_id TEXT NOT NULL,
  month TEXT NOT NULL,
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_pmkp_entries_month ON public.pmkp_entries (month);
CREATE INDEX IF NOT EXISTS idx_pmkp_entries_indicator ON public.pmkp_entries (indicator_id);

CREATE TABLE IF NOT EXISTS public.pmkp_ikp_reports (
  id TEXT PRIMARY KEY,
  incident_date TEXT NOT NULL,
  risk_band TEXT NOT NULL,
  investigation_status TEXT NOT NULL,
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_pmkp_ikp_date ON public.pmkp_ikp_reports (incident_date DESC);

CREATE TABLE IF NOT EXISTS public.pmkp_culture_surveys (
  id TEXT PRIMARY KEY,
  period_year INTEGER NOT NULL,
  payload JSONB NOT NULL,
  submitted_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE INDEX IF NOT EXISTS idx_pmkp_culture_year ON public.pmkp_culture_surveys (period_year);

-- RLS Policies (akses hanya untuk pengguna terautentikasi)
ALTER TABLE public.pmkp_entries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pmkp_ikp_reports ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.pmkp_culture_surveys ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS pmkp_entries_auth_all ON public.pmkp_entries;
CREATE POLICY pmkp_entries_auth_all ON public.pmkp_entries
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS pmkp_ikp_auth_all ON public.pmkp_ikp_reports;
CREATE POLICY pmkp_ikp_auth_all ON public.pmkp_ikp_reports
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS pmkp_culture_auth_all ON public.pmkp_culture_surveys;
CREATE POLICY pmkp_culture_auth_all ON public.pmkp_culture_surveys
  FOR ALL TO authenticated USING (true) WITH CHECK (true);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.pmkp_entries TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pmkp_ikp_reports TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.pmkp_culture_surveys TO authenticated;
