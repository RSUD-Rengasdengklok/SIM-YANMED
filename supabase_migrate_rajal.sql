-- Optional Supabase migration for SIM-RAWAT JALAN & 6-Role RBAC
-- Run this in Supabase SQL Editor if you want cloud persistence for Rawat Jalan.
-- Without running this, the app automatically uses local browser fallback storage.

CREATE TABLE IF NOT EXISTS public.rajal_state_store (
  id TEXT PRIMARY KEY,
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Extend profiles table with optional poliklinik scope for Rawat Jalan users
ALTER TABLE public.profiles
  ADD COLUMN IF NOT EXISTS rajal_poli_scope JSONB DEFAULT NULL;

-- Ensure new role keys exist in role_permissions
INSERT INTO public.role_permissions (role, dashboard, input_data, edit_data, hapus_data, verifikasi_hasil, integrasi_rujukan, generate_laporan, master_data, audit_log, manajemen_user_role, akses_lintas_unit)
VALUES
  ('KA_INSTALASI', true, true, true, true, true, true, true, true, true, false, false),
  ('MOD', true, true, true, false, true, true, true, false, true, false, true)
ON CONFLICT (role) DO NOTHING;

-- Enable RLS
ALTER TABLE public.rajal_state_store ENABLE ROW LEVEL SECURITY;

-- Public read access is NOT granted directly to rajal_state_store because it contains visit records.
-- Authenticated staff may read/write; restrict further in production using role claims if needed.
DROP POLICY IF EXISTS "rajal_state_auth_all" ON public.rajal_state_store;
CREATE POLICY "rajal_state_auth_all"
  ON public.rajal_state_store
  FOR ALL
  TO authenticated
  USING (true)
  WITH CHECK (true);

GRANT SELECT, INSERT, UPDATE, DELETE ON public.rajal_state_store TO authenticated;
