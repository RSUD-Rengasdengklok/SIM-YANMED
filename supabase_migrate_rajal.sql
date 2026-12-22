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

-- Expand role CHECK constraints on profiles and role_permissions to include KA_INSTALASI and MOD
ALTER TABLE public.profiles
  DROP CONSTRAINT IF EXISTS profiles_role_check;
ALTER TABLE public.profiles
  ADD CONSTRAINT profiles_role_check
  CHECK (role IN ('SUPER_ADMIN', 'MANAJEMEN', 'KA_INSTALASI', 'KEPALA_UNIT', 'MOD', 'STAF_UNIT'));

ALTER TABLE public.role_permissions
  DROP CONSTRAINT IF EXISTS role_permissions_role_check;
ALTER TABLE public.role_permissions
  ADD CONSTRAINT role_permissions_role_check
  CHECK (role IN ('SUPER_ADMIN', 'MANAJEMEN', 'KA_INSTALASI', 'KEPALA_UNIT', 'MOD', 'STAF_UNIT'));

-- Guard rajal_poli_scope along with other privileged profile columns
CREATE OR REPLACE FUNCTION public.guard_profile_privileged_columns()
RETURNS TRIGGER
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
BEGIN
  IF auth.uid() IS NOT NULL AND NOT public.is_management_or_admin() THEN
    IF NEW.role IS DISTINCT FROM OLD.role
       OR NEW.unit_code IS DISTINCT FROM OLD.unit_code
       OR NEW.username IS DISTINCT FROM OLD.username
       OR NEW.status_aktif IS DISTINCT FROM OLD.status_aktif
       OR NEW.rajal_poli_scope IS DISTINCT FROM OLD.rajal_poli_scope THEN
      RAISE EXCEPTION 'Hanya Super Admin / Manajemen yang dapat mengubah username, role, unit, cakupan poli, atau status aktif.';
    END IF;
  END IF;
  RETURN NEW;
END;
$$;

-- Ensure new role keys exist in role_permissions
INSERT INTO public.role_permissions (role, dashboard, input_data, edit_data, hapus_data, verifikasi_hasil, integrasi_rujukan, generate_laporan, master_data, audit_log, manajemen_user_role, akses_lintas_unit)
VALUES
  ('KA_INSTALASI', true, true, true, true, true, true, true, true, true, false, false),
  ('MOD',          true, true, true, false, true, true, true, false, true, false, true)
ON CONFLICT (role) DO NOTHING;

-- Update existing RLS policies so KA_INSTALASI and MOD work properly across tables
DROP POLICY IF EXISTS "master_write" ON public.master_data;
CREATE POLICY "master_write" ON public.master_data FOR ALL TO authenticated
  USING (
    public.is_management_or_admin()
    OR (public.current_user_role() IN ('KEPALA_UNIT', 'KA_INSTALASI') AND unit_code = public.current_user_unit())
  )
  WITH CHECK (
    public.is_management_or_admin()
    OR (public.current_user_role() IN ('KEPALA_UNIT', 'KA_INSTALASI') AND unit_code = public.current_user_unit())
  );

DROP POLICY IF EXISTS "records_select" ON public.service_records;
CREATE POLICY "records_select" ON public.service_records FOR SELECT TO authenticated
  USING (
    public.is_management_or_admin()
    OR public.current_user_role() = 'MOD'
    OR unit_code = public.current_user_unit()
  );

DROP POLICY IF EXISTS "records_insert" ON public.service_records;
CREATE POLICY "records_insert" ON public.service_records FOR INSERT TO authenticated
  WITH CHECK (
    public.is_management_or_admin()
    OR public.current_user_role() = 'MOD'
    OR (unit_code = public.current_user_unit() AND public.current_user_role() IN ('KEPALA_UNIT', 'KA_INSTALASI', 'STAF_UNIT'))
  );

DROP POLICY IF EXISTS "records_update" ON public.service_records;
CREATE POLICY "records_update" ON public.service_records FOR UPDATE TO authenticated
  USING (
    public.is_management_or_admin()
    OR public.current_user_role() = 'MOD'
    OR unit_code = public.current_user_unit()
  )
  WITH CHECK (
    public.is_management_or_admin()
    OR public.current_user_role() = 'MOD'
    OR unit_code = public.current_user_unit()
  );

DROP POLICY IF EXISTS "records_delete" ON public.service_records;
CREATE POLICY "records_delete" ON public.service_records FOR DELETE TO authenticated
  USING (
    public.is_management_or_admin()
    OR (unit_code = public.current_user_unit() AND public.current_user_role() IN ('KEPALA_UNIT', 'KA_INSTALASI'))
  );

DROP POLICY IF EXISTS "referrals_select" ON public.cross_unit_referrals;
CREATE POLICY "referrals_select" ON public.cross_unit_referrals FOR SELECT TO authenticated
  USING (
    public.is_management_or_admin()
    OR public.current_user_role() = 'MOD'
    OR from_unit = public.current_user_unit()
    OR to_unit = public.current_user_unit()
  );

DROP POLICY IF EXISTS "referrals_insert" ON public.cross_unit_referrals;
CREATE POLICY "referrals_insert" ON public.cross_unit_referrals FOR INSERT TO authenticated
  WITH CHECK (
    public.is_management_or_admin()
    OR public.current_user_role() = 'MOD'
    OR from_unit = public.current_user_unit()
  );

DROP POLICY IF EXISTS "referrals_update" ON public.cross_unit_referrals;
CREATE POLICY "referrals_update" ON public.cross_unit_referrals FOR UPDATE TO authenticated
  USING (
    public.is_management_or_admin()
    OR public.current_user_role() = 'MOD'
    OR from_unit = public.current_user_unit()
    OR to_unit = public.current_user_unit()
  );

DROP POLICY IF EXISTS "notif_select" ON public.notifications;
CREATE POLICY "notif_select" ON public.notifications FOR SELECT TO authenticated
  USING (
    public.is_management_or_admin()
    OR public.current_user_role() = 'MOD'
    OR target_unit = 'ALL'
    OR target_unit = public.current_user_unit()
  );

DROP POLICY IF EXISTS "notif_update" ON public.notifications;
CREATE POLICY "notif_update" ON public.notifications FOR UPDATE TO authenticated
  USING (
    public.is_management_or_admin()
    OR public.current_user_role() = 'MOD'
    OR target_unit = 'ALL'
    OR target_unit = public.current_user_unit()
  );

DROP POLICY IF EXISTS "audit_select" ON public.audit_logs;
CREATE POLICY "audit_select" ON public.audit_logs FOR SELECT TO authenticated
  USING (
    public.is_management_or_admin()
    OR public.current_user_role() = 'MOD'
    OR (public.current_user_role() IN ('KEPALA_UNIT', 'KA_INSTALASI') AND unit_code = public.current_user_unit())
  );

DROP POLICY IF EXISTS "report_logs_select" ON public.report_logs;
CREATE POLICY "report_logs_select" ON public.report_logs FOR SELECT TO authenticated
  USING (
    public.is_management_or_admin()
    OR public.current_user_role() = 'MOD'
    OR unit_scope = public.current_user_unit()
  );

-- Enable RLS on rajal_state_store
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

GRANT SELECT, INSERT, UPDATE, DELETE ON public.rajal_state_store TO authenticated, service_role;
