-- Optional Supabase migration for SIM-IBS (Instalasi Bedah Sentral)
-- Run this in Supabase SQL Editor if you want cloud persistence for IBS.
-- Without running this, the app automatically uses safe local browser fallback storage.

CREATE TABLE IF NOT EXISTS public.ibs_state_store (
  id TEXT PRIMARY KEY,
  payload JSONB NOT NULL,
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

ALTER TABLE public.ibs_state_store ENABLE ROW LEVEL SECURITY;

-- Public anon access is NOT granted directly because ibs_state_store holds patient identifiers.
-- Public TV Display should only read anonymized Zero-PII summaries (via edge/server or sanitized state).
-- MOD is explicitly excluded from IBS access.
DROP POLICY IF EXISTS "ibs_state_auth_all" ON public.ibs_state_store;
CREATE POLICY "ibs_state_auth_all"
  ON public.ibs_state_store
  FOR ALL
  TO authenticated
  USING (
    public.current_user_role() IN ('SUPER_ADMIN', 'MANAJEMEN', 'KA_INSTALASI')
    OR (public.current_user_unit() = 'IBS' AND public.current_user_role() <> 'MOD')
  )
  WITH CHECK (
    public.current_user_role() IN ('SUPER_ADMIN', 'MANAJEMEN', 'KA_INSTALASI')
    OR (public.current_user_unit() = 'IBS' AND public.current_user_role() <> 'MOD')
  );

GRANT SELECT, INSERT, UPDATE, DELETE ON public.ibs_state_store TO authenticated, service_role;
