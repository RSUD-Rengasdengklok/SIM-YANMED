-- Optional Supabase migration for SIM-Laboratorium (Patologi Klinik) & Arsip Import NUHA terpisah.
-- Jalankan SQL ini di Supabase SQL Editor bila ingin persistensi cloud untuk Laboratorium.
-- Tanpa menjalankan skrip ini, aplikasi otomatis menggunakan penyimpanan lokal fallback yang aman.

CREATE TABLE IF NOT EXISTS public.lab_state_store (
  id TEXT PRIMARY KEY,
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

CREATE TABLE IF NOT EXISTS public.lab_nuha_store (
  id TEXT PRIMARY KEY,
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.lab_state_store ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.lab_nuha_store ENABLE ROW LEVEL SECURITY;

-- Akses anon publik TIDAK dibuka langsung karena tabel memuat identitas pasien internal.
-- Layar TV Publik hanya membaca ringkasan Zero-PII melalui endpoint /api/public/lab-tv.
-- Role MOD secara eksplisit DIKECUALIKAN dari akses modul Laboratorium.

DROP POLICY IF EXISTS "lab_state_auth_all" ON public.lab_state_store;
CREATE POLICY "lab_state_auth_all"
  ON public.lab_state_store
  FOR ALL
  TO authenticated
  USING (
    public.current_user_role() IN ('SUPER_ADMIN', 'MANAJEMEN', 'KA_INSTALASI')
    OR (public.current_user_unit() = 'LAB' AND public.current_user_role() <> 'MOD')
  )
  WITH CHECK (
    public.current_user_role() IN ('SUPER_ADMIN', 'MANAJEMEN', 'KA_INSTALASI')
    OR (public.current_user_unit() = 'LAB' AND public.current_user_role() <> 'MOD')
  );

DROP POLICY IF EXISTS "lab_nuha_auth_all" ON public.lab_nuha_store;
CREATE POLICY "lab_nuha_auth_all"
  ON public.lab_nuha_store
  FOR ALL
  TO authenticated
  USING (
    public.current_user_role() IN ('SUPER_ADMIN', 'MANAJEMEN', 'KA_INSTALASI')
    OR (public.current_user_unit() = 'LAB' AND public.current_user_role() <> 'MOD')
  )
  WITH CHECK (
    public.current_user_role() IN ('SUPER_ADMIN', 'MANAJEMEN', 'KA_INSTALASI')
    OR (public.current_user_unit() = 'LAB' AND public.current_user_role() <> 'MOD')
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON public.lab_state_store TO authenticated, service_role;
GRANT SELECT, INSERT, UPDATE, DELETE ON public.lab_nuha_store TO authenticated, service_role;
