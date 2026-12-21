-- ============================================================================
-- MIGRASI MODUL INTENSIF & PERINATOLOGI (ICU, PICU, NICU, PERINA & EKSPANSI HCU)
-- RSUD Rengasdengklok · SIM-YANMED & Penunjang Medis
-- Standar: SK Direktur No. 000.8.1.1/337/RSUD-Rdk/XI/2026 & Pedoman PMKP RSUD
-- Jalankan sekali di Supabase SQL Editor (idempoten / aman dijalankan ulang)
-- ============================================================================

-- Helper akses modul Intensif & Perinatologi (Super Admin, Manajemen, atau unit Intensif/Perinatologi)
create or replace function public.can_access_ipi()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.status_aktif = true
      and (
        p.role in ('SUPER_ADMIN', 'MANAJEMEN')
        or p.unit_code in ('ALL', 'ICU', 'PICU', 'NICU', 'PERINA', 'HCU')
      )
  );
$$;

create or replace function public.can_manage_ipi_master()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles p
    where p.id = auth.uid()
      and p.status_aktif = true
      and (
        p.role in ('SUPER_ADMIN', 'MANAJEMEN')
        or (p.role = 'KEPALA_UNIT' and p.unit_code in ('ALL', 'ICU', 'PICU', 'NICU', 'PERINA', 'HCU'))
      )
  );
$$;

-- 1. MASTER BED INTENSIF & PERINATOLOGI (19 Aktif + 5 Ekspansi HCU)
create table if not exists public.ipi_beds (
  id_bed text primary key,
  kode_unit text not null check (kode_unit in ('ICU', 'PICU', 'NICU', 'PERINA', 'HCU')),
  nama_unit text not null,
  lantai text not null default 'Lantai 3',
  tipe_bed text not null default 'Reguler',
  no_bed text not null unique,
  is_active boolean not null default true,
  status_bed text not null default 'READY' check (status_bed in ('READY', 'OCCUPIED', 'CLEANING', 'MAINTENANCE')),
  active_episode_id text not null default '',
  catatan_bed text not null default '',
  updated_at timestamptz not null default now()
);

create index if not exists idx_ipi_beds_unit_active on public.ipi_beds(kode_unit, is_active);
create index if not exists idx_ipi_beds_status on public.ipi_beds(status_bed);

-- 2. EPISODE PASIEN INTENSIF & PERINATOLOGI (Admisi Adaptif, Readmission, Mutasi, Discharge)
create table if not exists public.ipi_episodes (
  id_episode text primary key,
  timestamp_input timestamptz not null default now(),
  periode_bulan text not null,
  periode_triwulan text not null check (periode_triwulan in ('Q1', 'Q2', 'Q3', 'Q4')),
  tahun integer not null,
  sif_masuk text not null default 'SIF 1',
  petugas_input text not null default '',
  kode_unit text not null check (kode_unit in ('ICU', 'PICU', 'NICU', 'PERINA', 'HCU')),
  nama_unit text not null,
  id_bed text not null references public.ipi_beds(id_bed) on update cascade,
  no_bed text not null,
  tipe_bed text not null default 'Reguler',
  status_rawat text not null default 'DIRAWAT'
    check (status_rawat in ('DIRAWAT', 'RENCANA_PINDAH', 'PINDAH_UNIT', 'PINDAH_RANAP', 'PULANG', 'DIRUJUK', 'MENINGGAL')),
  no_rm text not null,
  nama_pasien text not null,
  nik text not null default '',
  jenis_kelamin text not null default 'L' check (jenis_kelamin in ('L', 'P')),
  tanggal_lahir date,
  usia_teks text not null default '-',
  kategori_usia text not null default '',
  jenis_jaminan text not null default 'BPJS Kesehatan',
  asal_masuk text not null default 'IGD',
  tgl_masuk date not null,
  jam_masuk text not null default '00:00',
  dpjp_utama text not null default '',
  dpjp_konsulen text not null default '',
  kode_icd10 text not null default '',
  diagnosis_masuk text not null default '',
  diagnosis_keluar text not null default '',
  alat_bantu_napas text not null default 'Tanpa Alat',
  tgl_mulai_ventilator date,
  tgl_lepas_ventilator date,
  total_hari_ventilator integer not null default 0,
  pakai_inkubator boolean not null default false,
  pakai_monitor boolean not null default true,
  kriteria_prioritas_icu text not null default 'N/A',
  skor_apache_sofa text not null default 'N/A',
  is_readmission_icu_72j boolean not null default false,
  jam_sejak_keluar_sebelumnya numeric(8,1),
  kejadian_jatuh_cacat boolean not null default false,
  kondisi_pindah_ranap text not null default 'N/A',
  is_readmission_picu_48j boolean not null default false,
  alasan_masuk_kembali text not null default '',
  dpjp_sebelumnya text not null default '',
  berat_lahir_gram integer,
  kategori_bbl text not null default 'N/A',
  keterangan_bbl text not null default 'N/A',
  status_penanganan_bblr text not null default 'N/A',
  kriteria_inklusi_bblr text not null default 'N/A',
  usia_gestasi_minggu text not null default 'N/A',
  apgar_menit_1 integer,
  kriteria_asfiksia_apgar text not null default 'N/A',
  terpasang_alat_napas_asf text not null default 'N/A',
  apgar_menit_5 integer,
  kriteria_inklusi_asfiksia text not null default 'N/A',
  apgar_1_5 text not null default 'N/A',
  tempat_lahir text not null default 'N/A',
  eksklusi_kongenital_fatal boolean not null default false,
  kasus_asfiksia text not null default 'N/A',
  outcome_asfiksia text not null default 'N/A',
  pelaksanaan_imd_1jam text not null default 'N/A',
  pelaksanaan_pmk text not null default 'N/A',
  edukasi_asi_eksklusif text not null default 'N/A',
  risiko_jatuh text not null default 'Sedang',
  upaya_cegah_jatuh text not null default 'N/A',
  identifikasi_pasien text not null default 'Patuh',
  jenis_insiden text not null default 'Tidak Cedera',
  sasaran_keselamatan text not null default 'Tidak Ada',
  status_infeksius text not null default 'Non Infeksius',
  surveilans_ppi text not null default 'Tidak Ada',
  tgl_keluar date,
  jam_keluar text not null default '',
  cara_keluar text not null default '',
  unit_tujuan_pindah text not null default '',
  kategori_meninggal text not null default '',
  lama_dirawat_los integer not null default 0,
  kejadian_vap_hais boolean not null default false,
  catatan_klinis text not null default '',
  parent_episode_id text,
  updated_at timestamptz not null default now()
);

-- Upgrade Non-Destruktif (Idempoten untuk tabel ipi_episodes yang sudah ada)
alter table public.ipi_episodes add column if not exists keterangan_bbl text not null default 'N/A';
alter table public.ipi_episodes add column if not exists status_penanganan_bblr text not null default 'N/A';
alter table public.ipi_episodes add column if not exists kriteria_inklusi_bblr text not null default 'N/A';
alter table public.ipi_episodes add column if not exists apgar_menit_1 integer;
alter table public.ipi_episodes add column if not exists kriteria_asfiksia_apgar text not null default 'N/A';
alter table public.ipi_episodes add column if not exists terpasang_alat_napas_asf text not null default 'N/A';
alter table public.ipi_episodes add column if not exists apgar_menit_5 integer;
alter table public.ipi_episodes add column if not exists kriteria_inklusi_asfiksia text not null default 'N/A';
alter table public.ipi_episodes add column if not exists risiko_jatuh text not null default 'Sedang';
alter table public.ipi_episodes add column if not exists upaya_cegah_jatuh text not null default 'N/A';
alter table public.ipi_episodes add column if not exists identifikasi_pasien text not null default 'Patuh';
alter table public.ipi_episodes add column if not exists jenis_insiden text not null default 'Tidak Cedera';
alter table public.ipi_episodes add column if not exists sasaran_keselamatan text not null default 'Tidak Ada';
alter table public.ipi_episodes add column if not exists status_infeksius text not null default 'Non Infeksius';
alter table public.ipi_episodes add column if not exists surveilans_ppi text not null default 'Tidak Ada';
alter table public.ipi_episodes add column if not exists alasan_masuk_kembali text not null default '';
alter table public.ipi_episodes add column if not exists dpjp_sebelumnya text not null default '';

create index if not exists idx_ipi_episodes_norm on public.ipi_episodes(no_rm);
create index if not exists idx_ipi_episodes_unit_status on public.ipi_episodes(kode_unit, status_rawat);
create index if not exists idx_ipi_episodes_tgl_masuk on public.ipi_episodes(tgl_masuk desc);
create index if not exists idx_ipi_episodes_tahun_bulan on public.ipi_episodes(tahun, periode_bulan);
create index if not exists idx_ipi_episodes_safety_ppi on public.ipi_episodes(risiko_jatuh, status_infeksius, surveilans_ppi);

-- 3. SENSUS SHIFT HARIAN (3x Shift + Rasio Perawat)
create table if not exists public.ipi_shift_census (
  id_sensus text primary key,
  tanggal date not null,
  periode_bulan text not null,
  periode_triwulan text not null,
  tahun integer not null,
  kode_unit text not null check (kode_unit in ('ICU', 'PICU', 'NICU', 'PERINA', 'HCU')),
  nama_unit text not null,
  sif text not null check (sif in ('SIF 1', 'SIF 2', 'SIF 3')),
  petugas_pj text not null default '',
  pasien_awal integer not null default 0,
  pasien_masuk integer not null default 0,
  pindah_masuk integer not null default 0,
  keluar_hidup_pindah integer not null default 0,
  pulang_aps integer not null default 0,
  dirujuk integer not null default 0,
  meninggal_kurang48 integer not null default 0,
  meninggal_lebih48 integer not null default 0,
  pasien_sisa_akhir integer not null default 0,
  jml_pasien_ventilator integer not null default 0,
  jml_perawat_jaga integer not null default 1,
  status_rasio_perawat text not null default 'Sesuai',
  status_konfirmasi text not null default 'Ada Pasien/Mutasi',
  catatan_operan text not null default '',
  timestamp_konfirmasi timestamptz not null default now()
);

create index if not exists idx_ipi_census_period on public.ipi_shift_census(tahun, periode_bulan, kode_unit);

-- 4. OBSERVASI HARIAN 6 SKP
create table if not exists public.ipi_skp_logs (
  id_log text primary key,
  tanggal date not null,
  periode_bulan text not null,
  periode_triwulan text not null,
  tahun integer not null,
  kode_unit text not null check (kode_unit in ('ICU', 'PICU', 'NICU', 'PERINA', 'HCU')),
  sif text not null check (sif in ('SIF 1', 'SIF 2', 'SIF 3')),
  skp1_num integer not null default 0,
  skp1_den integer not null default 0,
  skp2_num integer not null default 0,
  skp2_den integer not null default 0,
  skp3_num integer not null default 0,
  skp3_den integer not null default 0,
  skp4_num integer not null default 0,
  skp4_den integer not null default 0,
  skp5_num integer not null default 0,
  skp5_den integer not null default 0,
  skp6_num integer not null default 0,
  skp6_den integer not null default 0,
  petugas_input text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists idx_ipi_skp_period on public.ipi_skp_logs(tahun, periode_bulan, kode_unit);

-- 5. LOG SDM UNIT, KENDALA ALKES/SARPRAS & RIWAYAT LAPORAN
create table if not exists public.ipi_logs (
  id_record text primary key,
  timestamp timestamptz not null default now(),
  tipe_record text not null check (tipe_record in ('SDM_UNIT', 'KENDALA_RTL', 'LAPORAN')),
  periode_bulan text not null,
  tahun integer not null,
  kode_unit text not null default 'ALL',
  pembuat text not null default '',
  judul_atau_kategori text not null,
  detail_deskripsi text not null default '',
  tindak_lanjut_atau_format text not null default '',
  status_tindak_lanjut text not null default 'Dalam Proses'
);

-- 6. MASTER REFERENSI IPI (DPJP, Alat Kritis, Jaminan, Asal Masuk, Cara Keluar, ICD-10)
create table if not exists public.ipi_references (
  id text primary key,
  kategori text not null check (kategori in ('DPJP', 'ALAT_KRITIS', 'JAMINAN', 'ASAL_MASUK', 'CARA_KELUAR', 'ICD10')),
  kode text not null,
  nilai text not null,
  sub_info text not null default ''
);

-- Aktifkan RLS & Kebijakan Akses Eksplisit per Operasi
alter table public.ipi_beds enable row level security;
alter table public.ipi_episodes enable row level security;
alter table public.ipi_shift_census enable row level security;
alter table public.ipi_skp_logs enable row level security;
alter table public.ipi_logs enable row level security;
alter table public.ipi_references enable row level security;

-- ipi_beds
drop policy if exists "ipi_beds_select" on public.ipi_beds;
drop policy if exists "ipi_beds_write" on public.ipi_beds;
drop policy if exists "ipi_beds_insert" on public.ipi_beds;
drop policy if exists "ipi_beds_update" on public.ipi_beds;
drop policy if exists "ipi_beds_delete" on public.ipi_beds;
create policy "ipi_beds_select" on public.ipi_beds for select to authenticated using (public.can_access_ipi());
create policy "ipi_beds_insert" on public.ipi_beds for insert to authenticated with check (public.can_access_ipi());
create policy "ipi_beds_update" on public.ipi_beds for update to authenticated using (public.can_access_ipi()) with check (public.can_access_ipi());
create policy "ipi_beds_delete" on public.ipi_beds for delete to authenticated using (public.can_manage_ipi_master());

-- ipi_episodes
drop policy if exists "ipi_episodes_all" on public.ipi_episodes;
drop policy if exists "ipi_episodes_select" on public.ipi_episodes;
drop policy if exists "ipi_episodes_insert" on public.ipi_episodes;
drop policy if exists "ipi_episodes_update" on public.ipi_episodes;
drop policy if exists "ipi_episodes_delete" on public.ipi_episodes;
create policy "ipi_episodes_select" on public.ipi_episodes for select to authenticated using (public.can_access_ipi());
create policy "ipi_episodes_insert" on public.ipi_episodes for insert to authenticated with check (public.can_access_ipi());
create policy "ipi_episodes_update" on public.ipi_episodes for update to authenticated using (public.can_access_ipi()) with check (public.can_access_ipi());
create policy "ipi_episodes_delete" on public.ipi_episodes for delete to authenticated using (public.can_access_ipi());

-- ipi_shift_census
drop policy if exists "ipi_census_all" on public.ipi_shift_census;
drop policy if exists "ipi_census_select" on public.ipi_shift_census;
drop policy if exists "ipi_census_insert" on public.ipi_shift_census;
drop policy if exists "ipi_census_update" on public.ipi_shift_census;
drop policy if exists "ipi_census_delete" on public.ipi_shift_census;
create policy "ipi_census_select" on public.ipi_shift_census for select to authenticated using (public.can_access_ipi());
create policy "ipi_census_insert" on public.ipi_shift_census for insert to authenticated with check (public.can_access_ipi());
create policy "ipi_census_update" on public.ipi_shift_census for update to authenticated using (public.can_access_ipi()) with check (public.can_access_ipi());
create policy "ipi_census_delete" on public.ipi_shift_census for delete to authenticated using (public.can_access_ipi());

-- ipi_skp_logs
drop policy if exists "ipi_skp_all" on public.ipi_skp_logs;
drop policy if exists "ipi_skp_select" on public.ipi_skp_logs;
drop policy if exists "ipi_skp_insert" on public.ipi_skp_logs;
drop policy if exists "ipi_skp_update" on public.ipi_skp_logs;
drop policy if exists "ipi_skp_delete" on public.ipi_skp_logs;
create policy "ipi_skp_select" on public.ipi_skp_logs for select to authenticated using (public.can_access_ipi());
create policy "ipi_skp_insert" on public.ipi_skp_logs for insert to authenticated with check (public.can_access_ipi());
create policy "ipi_skp_update" on public.ipi_skp_logs for update to authenticated using (public.can_access_ipi()) with check (public.can_access_ipi());
create policy "ipi_skp_delete" on public.ipi_skp_logs for delete to authenticated using (public.can_access_ipi());

-- ipi_logs
drop policy if exists "ipi_logs_all" on public.ipi_logs;
drop policy if exists "ipi_logs_select" on public.ipi_logs;
drop policy if exists "ipi_logs_insert" on public.ipi_logs;
drop policy if exists "ipi_logs_update" on public.ipi_logs;
drop policy if exists "ipi_logs_delete" on public.ipi_logs;
create policy "ipi_logs_select" on public.ipi_logs for select to authenticated using (public.can_access_ipi());
create policy "ipi_logs_insert" on public.ipi_logs for insert to authenticated with check (public.can_access_ipi());
create policy "ipi_logs_update" on public.ipi_logs for update to authenticated using (public.can_access_ipi()) with check (public.can_access_ipi());
create policy "ipi_logs_delete" on public.ipi_logs for delete to authenticated using (public.can_access_ipi());

-- ipi_references
drop policy if exists "ipi_ref_select" on public.ipi_references;
drop policy if exists "ipi_ref_write" on public.ipi_references;
drop policy if exists "ipi_ref_insert" on public.ipi_references;
drop policy if exists "ipi_ref_update" on public.ipi_references;
drop policy if exists "ipi_ref_delete" on public.ipi_references;
create policy "ipi_ref_select" on public.ipi_references for select to authenticated using (public.can_access_ipi());
create policy "ipi_ref_insert" on public.ipi_references for insert to authenticated with check (public.can_manage_ipi_master());
create policy "ipi_ref_update" on public.ipi_references for update to authenticated using (public.can_manage_ipi_master()) with check (public.can_manage_ipi_master());
create policy "ipi_ref_delete" on public.ipi_references for delete to authenticated using (public.can_manage_ipi_master());

-- Hak Akses GRANT Eksplisit untuk Authenticated & Service Role
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on
  public.ipi_beds,
  public.ipi_episodes,
  public.ipi_shift_census,
  public.ipi_skp_logs,
  public.ipi_logs,
  public.ipi_references
to authenticated, service_role;
grant execute on function public.can_access_ipi() to authenticated;
grant execute on function public.can_manage_ipi_master() to authenticated;

-- Seed 24 Bed (19 Aktif + 5 Ekspansi HCU Non-Aktif) secara idempoten
insert into public.ipi_beds (id_bed, kode_unit, nama_unit, lantai, tipe_bed, no_bed, is_active, status_bed, catatan_bed) values
  ('BED-ICU-01', 'ICU', 'Intensive Care Unit (ICU)', 'Lantai 3', 'Reguler', 'ICU-01', true, 'READY', ''),
  ('BED-ICU-02', 'ICU', 'Intensive Care Unit (ICU)', 'Lantai 3', 'Reguler', 'ICU-02', true, 'READY', ''),
  ('BED-ICU-03', 'ICU', 'Intensive Care Unit (ICU)', 'Lantai 3', 'Reguler', 'ICU-03', true, 'READY', ''),
  ('BED-ICU-04', 'ICU', 'Intensive Care Unit (ICU)', 'Lantai 3', 'Reguler', 'ICU-04', true, 'READY', ''),
  ('BED-ICU-05', 'ICU', 'Intensive Care Unit (ICU)', 'Lantai 3', 'Reguler', 'ICU-05', true, 'READY', ''),
  ('BED-ICU-06', 'ICU', 'Intensive Care Unit (ICU)', 'Lantai 3', 'Reguler', 'ICU-06', true, 'READY', ''),
  ('BED-ICU-07', 'ICU', 'Intensive Care Unit (ICU)', 'Lantai 3', 'Reguler', 'ICU-07', true, 'READY', ''),
  ('BED-ISO-ICU-01', 'ICU', 'Intensive Care Unit (ICU)', 'Lantai 3', 'Isolasi', 'ISO-ICU-01', true, 'READY', 'Tekanan Negatif'),
  ('BED-ISO-ICU-02', 'ICU', 'Intensive Care Unit (ICU)', 'Lantai 3', 'Isolasi', 'ISO-ICU-02', true, 'READY', 'Tekanan Negatif'),
  ('BED-PICU-01', 'PICU', 'Pediatric Intensive Care Unit (PICU)', 'Lantai 5', 'Reguler', 'PICU-01', true, 'READY', ''),
  ('BED-PICU-02', 'PICU', 'Pediatric Intensive Care Unit (PICU)', 'Lantai 5', 'Reguler', 'PICU-02', true, 'READY', ''),
  ('BED-NICU-01', 'NICU', 'Neonatal Intensive Care Unit (NICU)', 'Lantai 3', 'Inkubator', 'NICU-01', true, 'READY', 'Ventilator Neonatal'),
  ('BED-NICU-02', 'NICU', 'Neonatal Intensive Care Unit (NICU)', 'Lantai 3', 'Inkubator', 'NICU-02', true, 'READY', 'Ventilator Neonatal'),
  ('BED-PERINA-01', 'PERINA', 'Perinatologi (PERINA)', 'Lantai 3', 'Box Bayi', 'PERINA-01', true, 'READY', ''),
  ('BED-PERINA-02', 'PERINA', 'Perinatologi (PERINA)', 'Lantai 3', 'Box Bayi', 'PERINA-02', true, 'READY', ''),
  ('BED-PERINA-03', 'PERINA', 'Perinatologi (PERINA)', 'Lantai 3', 'Box Bayi', 'PERINA-03', true, 'READY', ''),
  ('BED-PERINA-04', 'PERINA', 'Perinatologi (PERINA)', 'Lantai 3', 'Box Bayi', 'PERINA-04', true, 'READY', ''),
  ('BED-PERINA-05', 'PERINA', 'Perinatologi (PERINA)', 'Lantai 3', 'Box Bayi', 'PERINA-05', true, 'READY', ''),
  ('BED-PERINA-06', 'PERINA', 'Perinatologi (PERINA)', 'Lantai 3', 'Box Bayi', 'PERINA-06', true, 'READY', ''),
  ('BED-HCU-01', 'HCU', 'High Care Unit (HCU)', 'Lantai 4', 'Reguler', 'HCU-01', false, 'READY', 'Ekspansi Opsional'),
  ('BED-HCU-02', 'HCU', 'High Care Unit (HCU)', 'Lantai 4', 'Reguler', 'HCU-02', false, 'READY', 'Ekspansi Opsional'),
  ('BED-HCU-03', 'HCU', 'High Care Unit (HCU)', 'Lantai 4', 'Reguler', 'HCU-03', false, 'READY', 'Ekspansi Opsional'),
  ('BED-HCU-04', 'HCU', 'High Care Unit (HCU)', 'Lantai 4', 'Reguler', 'HCU-04', false, 'READY', 'Ekspansi Opsional'),
  ('BED-HCU-05', 'HCU', 'High Care Unit (HCU)', 'Lantai 4', 'Reguler', 'HCU-05', false, 'READY', 'Ekspansi Opsional')
on conflict (id_bed) do nothing;

-- Seed Alat Kritis Resmi RSUD
insert into public.ipi_references (id, kategori, kode, nilai, sub_info) values
  ('REF-ALAT-01', 'ALAT_KRITIS', 'VENTILATOR', '8', 'Ventilator Mekanik'),
  ('REF-ALAT-02', 'ALAT_KRITIS', 'INCUBATOR', '7', 'Baby Incubator'),
  ('REF-ALAT-03', 'ALAT_KRITIS', 'INFANT_WARMER', '2', 'Infant Warmer'),
  ('REF-ALAT-04', 'ALAT_KRITIS', 'CPAP', '3', 'CPAP Neonatal'),
  ('REF-ALAT-05', 'ALAT_KRITIS', 'MONITOR', '19', 'Patient Monitor'),
  ('REF-ALAT-06', 'ALAT_KRITIS', 'SYRINGE_PUMP', '12', 'Syringe Pump'),
  ('REF-ALAT-07', 'ALAT_KRITIS', 'INFUSION_PUMP', '8', 'Infusion Pump')
on conflict (id) do nothing;

-- RPC Publik Zero-PII untuk Layar TV Terpadu Slide ke-3 (anon & authenticated)
create or replace function public.get_ipi_public_tv()
returns jsonb
language sql
stable
security definer
set search_path = public
as $$
  select jsonb_build_object(
    'updatedAt', now(),
    'hcuActive', exists(select 1 from public.ipi_beds where kode_unit = 'HCU' and is_active = true),
    'beds', coalesce((
      select jsonb_agg(jsonb_build_object(
        'idBed', id_bed,
        'kodeUnit', kode_unit,
        'namaUnit', nama_unit,
        'lantai', lantai,
        'tipeBed', tipe_bed,
        'noBed', no_bed,
        'isActive', is_active,
        'statusBed', status_bed
      ) order by kode_unit, no_bed)
      from public.ipi_beds where is_active = true
    ), '[]'::jsonb),
    'equipmentUsed', jsonb_build_object(
      'VENTILATOR', (select count(*) from public.ipi_episodes where status_rawat = 'DIRAWAT' and alat_bantu_napas = 'Ventilator Mekanik'),
      'INCUBATOR', (select count(*) from public.ipi_episodes where status_rawat = 'DIRAWAT' and pakai_inkubator = true),
      'CPAP', (select count(*) from public.ipi_episodes where status_rawat = 'DIRAWAT' and alat_bantu_napas = 'CPAP'),
      'MONITOR', (select count(*) from public.ipi_episodes where status_rawat = 'DIRAWAT' and pakai_monitor = true)
    ),
    'equipmentTotals', coalesce((
      select jsonb_agg(jsonb_build_object(
        'kode', kode,
        'nilai', nilai,
        'subInfo', sub_info
      ))
      from public.ipi_references where kategori = 'ALAT_KRITIS'
    ), '[]'::jsonb)
  );
$$;

grant execute on function public.get_ipi_public_tv() to anon, authenticated, service_role;

-- Segarkan cache skema PostgREST agar API Supabase langsung mengenali perubahan tabel & izin
notify pgrst, 'reload schema';
