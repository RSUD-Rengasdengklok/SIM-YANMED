-- ============================================================================
-- SIM-YANMED & Penunjang RSUD Rengasdengklok
-- Skrip SQL Reset ke Kondisi Rumah Sakit Baru (Fresh Hospital State)
-- ============================================================================
-- TUJUAN:
--   Mengosongkan SELURUH data pasien, kunjungan, transaksi, stok darah,
--   klaim RM/Casemix, PMKP/IKP, rujukan lintas unit, notifikasi, riwayat
--   laporan, dan audit log di semua modul.
--
-- YANG TETAP DIPERTAHANKAN 100% (TIDAK BERUBAH):
--   * Akun pengguna & hak akses (profiles, role_permissions, auth.users)
--   * Master unit, pemeriksaan, dokter, staf, modalitas, jaminan, target mutu
--     (units, master_data)
--   * Master tempat tidur & kamar (igd_beds, igd_staff, ranap_beds -> READY,
--     ipi_beds -> READY, ipi_references, kamar OK IBS -> READY, bed PONEK -> READY)
--   * Master poliklinik, tindakan IBS, 253 katalog Lab Perda, referensi &
--     penandatangan, komponen & UTD BDRS (bdrs_components, bdrs_utd_sources,
--     bdrs_settings, ranap_settings).
--
-- CARA PAKAI:
--   Jalankan sekali di Supabase Dashboard -> SQL Editor (sebagai role postgres /
--   admin proyek). Skrip ini idempoten dan aman dijalankan walau beberapa
--   tabel modul opsional belum dimigrasi.
-- ============================================================================

BEGIN;

-- 1. Hapus seluruh data transaksional & log operasional (urutan aman FK)
DO $$
DECLARE
  tbl TEXT;
  transactional_tables TEXT[] := ARRAY[
    'service_records',
    'cross_unit_referrals',
    'notifications',
    'report_logs',
    'audit_logs',
    'igd_patients',
    'ranap_bayi_rawat_gabung',
    'ranap_quality_logs',
    'ranap_shift_census',
    'ranap_sensus_shift',
    'ranap_episodes',
    'ipi_skp_logs',
    'ipi_logs',
    'ipi_shift_census',
    'ipi_episodes',
    'bdrs_requests',
    'bdrs_blood_bags',
    'bdrs_restocks',
    'rm_claims_inap',
    'rm_claims_jalan',
    'rm_claims_pending',
    'rm_data_locks',
    'pmkp_entries',
    'pmkp_ikp_reports',
    'pmkp_culture_surveys',
    'rad_survey_identifikasi',
    'patient_pii_vault'
  ];
BEGIN
  FOREACH tbl IN ARRAY transactional_tables LOOP
    IF to_regclass('public.' || tbl) IS NOT NULL THEN
      EXECUTE format('DELETE FROM public.%I;', tbl);
    END IF;
  END LOOP;
END $$;

-- 2. Kembalikan seluruh tempat tidur Rawat Inap ke status READY (master bed tetap utuh)
DO $$
BEGIN
  IF to_regclass('public.ranap_beds') IS NOT NULL THEN
    UPDATE public.ranap_beds
    SET status_bed = 'READY',
        active_episode_id = NULL,
        catatan_bed = '',
        updated_at = NOW();
  END IF;
END $$;

-- 3. Kembalikan seluruh tempat tidur Intensif & Perinatologi ke status READY (master bed tetap utuh)
DO $$
BEGIN
  IF to_regclass('public.ipi_beds') IS NOT NULL THEN
    UPDATE public.ipi_beds
    SET status_bed = 'READY',
        active_episode_id = '',
        catatan_bed = '',
        updated_at = NOW();
  END IF;
END $$;

-- 4. Kosongkan catatan Asuhan Fatmawati di ranap_settings tanpa menghapus target & referensi master
DO $$
BEGIN
  IF to_regclass('public.ranap_settings') IS NOT NULL THEN
    UPDATE public.ranap_settings
    SET custom_references = jsonb_set(
          COALESCE(custom_references, '{}'::jsonb),
          '{asuhanFatmawati}',
          '[]'::jsonb,
          true
        ),
        updated_at = NOW()
    WHERE id = 'DEFAULT';
  END IF;
END $$;

-- 5. Reset JSON State Store: Rawat Jalan (pertahankan polis & references)
DO $$
BEGIN
  IF to_regclass('public.rajal_state_store') IS NOT NULL THEN
    UPDATE public.rajal_state_store
    SET payload = COALESCE(payload, '{}'::jsonb) || jsonb_build_object(
          'visits', '[]'::jsonb,
          'jamBuka', '[]'::jsonb,
          'sensus', '[]'::jsonb,
          'identifikasi', '[]'::jsonb,
          'logs', '[]'::jsonb
        ),
        updated_at = NOW()
    WHERE id = 'default';
    DELETE FROM public.rajal_state_store WHERE id = 'singleton';
  END IF;
END $$;

-- 6. Reset JSON State Store: PONEK & VK (pertahankan master beds->READY, ref, kinerjaTargets)
DO $$
BEGIN
  IF to_regclass('public.ponek_state') IS NOT NULL THEN
    UPDATE public.ponek_state
    SET payload = COALESCE(payload, '{}'::jsonb) || jsonb_build_object(
          'beds', COALESCE(
            (
              SELECT jsonb_agg(
                elem || jsonb_build_object(
                  'statusBed', 'READY',
                  'idTransaksiAktif', '',
                  'catatanBed', ''
                )
              )
              FROM jsonb_array_elements(COALESCE(payload->'beds', '[]'::jsonb)) AS elem
            ),
            '[]'::jsonb
          ),
          'ponekTrx', '[]'::jsonb,
          'vkTrx', '[]'::jsonb,
          'alatSkp', '[]'::jsonb,
          'sdmKendala', '[]'::jsonb,
          'asuhanKebidanan', '[]'::jsonb
        ),
        updated_at = NOW()
    WHERE id = 'default';
  END IF;
END $$;

-- 7. Reset JSON State Store: IBS (pertahankan kamarOk->READY, tindakan, referensi, signatories)
DO $$
BEGIN
  IF to_regclass('public.ibs_state_store') IS NOT NULL THEN
    UPDATE public.ibs_state_store
    SET payload = COALESCE(payload, '{}'::jsonb) || jsonb_build_object(
          'operations', '[]'::jsonb,
          'lingkunganLogs', '[]'::jsonb,
          'sdmRecords', '[]'::jsonb,
          'kendalaRtl', '[]'::jsonb,
          'reportLogs', '[]'::jsonb,
          'kamarOk', COALESCE(
            (
              SELECT jsonb_agg(
                elem || jsonb_build_object(
                  'statusSaatIni', 'READY',
                  'idOperasiAktif', ''
                )
              )
              FROM jsonb_array_elements(COALESCE(payload->'kamarOk', '[]'::jsonb)) AS elem
            ),
            '[]'::jsonb
          ),
          'signatories', COALESCE(payload->'signatories', '{}'::jsonb) || jsonb_build_object(
            'narasiPdsa', '',
            'rekomendasiEksekutif', ''
          ),
          'updatedAt', to_jsonb(NOW())
        ),
        updated_at = NOW()
    WHERE id = 'default';
    DELETE FROM public.ibs_state_store WHERE id = 'singleton';
  END IF;
END $$;

-- 8. Reset JSON State Store: Laboratorium (pertahankan 253 masterTests, referensi, signatories)
DO $$
BEGIN
  IF to_regclass('public.lab_state_store') IS NOT NULL THEN
    UPDATE public.lab_state_store
    SET payload = COALESCE(payload, '{}'::jsonb) || jsonb_build_object(
          'transactions', '[]'::jsonb,
          'kritisLogs', '[]'::jsonb,
          'rujukanKeluar', '[]'::jsonb,
          'auditSkp', '[]'::jsonb,
          'pmiQcLogs', '[]'::jsonb,
          'sdmKendala', '[]'::jsonb,
          'reportLogs', '[]'::jsonb,
          'signatories', COALESCE(payload->'signatories', '{}'::jsonb) || jsonb_build_object(
            'narasiPdsaPlan', '',
            'narasiPdsaDo', '',
            'narasiPdsaStudy', '',
            'narasiPdsaAct', ''
          ),
          'updatedAt', to_jsonb(NOW())
        ),
        updated_at = NOW()
    WHERE id = 'default';
    DELETE FROM public.lab_state_store WHERE id = 'singleton';
  END IF;
END $$;

-- 9. Reset JSON State Store: Arsip Lab NUHA (pertahankan masterRows jika ada, hapus rikjangRows & batches)
DO $$
BEGIN
  IF to_regclass('public.lab_nuha_store') IS NOT NULL THEN
    UPDATE public.lab_nuha_store
    SET payload = COALESCE(payload, '{}'::jsonb) || jsonb_build_object(
          'rikjangRows', '[]'::jsonb,
          'batches', '[]'::jsonb,
          'updatedAt', to_jsonb(NOW())
        ),
        updated_at = NOW()
    WHERE id = 'default';
    DELETE FROM public.lab_nuha_store WHERE id = 'singleton';
  END IF;
END $$;

COMMIT;
