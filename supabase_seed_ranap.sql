-- ============================================================================
-- SIM-YANMED & PENUNJANG — RSUD RENGASDENGKLOK
-- Skrip Tambahan Supabase: Modul Instalasi Rawat Inap (SIM-RANAP)
-- Referensi SK Direktur No. 000.8.1.1/337/RSUD-Rdk/XI/2026 (5 Zona / 123 Bed)
-- Jalankan seluruh skrip ini di Supabase Dashboard -> SQL Editor
-- Catatan: Tidak menambah dokter baru; 23 daftar dokter resmi tetap dipertahankan.
-- ============================================================================

-- 1. MASTER 123 TEMPAT TIDUR (5 ZONA)
create table if not exists public.ranap_beds (
  id text primary key,
  kode_bed text unique not null,
  kode_zona text not null check (kode_zona in ('Z01', 'Z02', 'Z03', 'Z04', 'Z05')),
  nama_zona text not null,
  lantai text not null,
  peruntukan text not null,
  no_kamar text not null,
  no_bed text not null,
  kelas text not null check (kelas in ('VVIP', 'VIP', 'Kelas 1', 'Kelas 2', 'Kelas 3', 'ISO')),
  status_bed text not null check (status_bed in ('READY', 'OCCUPIED', 'CLEANING', 'MAINTENANCE')) default 'READY',
  active_episode_id text,
  catatan_bed text not null default '',
  updated_at timestamptz not null default now()
);

create index if not exists idx_ranap_beds_zona on public.ranap_beds(kode_zona, status_bed);

-- 2. EPISODE PASIEN RAWAT INAP (SIKLUS ADMISI -> MUTU -> MUTASI -> PULANG)
create table if not exists public.ranap_episodes (
  id text primary key,
  timestamp_input text not null,
  periode_bulan text not null,
  periode_triwulan text not null,
  tahun integer not null,
  sif_masuk text not null check (sif_masuk in ('SIF 1', 'SIF 2', 'SIF 3')),
  petugas_input text not null,
  kode_zona text not null check (kode_zona in ('Z01', 'Z02', 'Z03', 'Z04', 'Z05')),
  nama_zona text not null,
  no_kamar text not null,
  no_bed text not null,
  kelas_perawatan text not null,
  bed_id text not null references public.ranap_beds(id),
  status_rawat text not null check (status_rawat in ('DIRAWAT', 'PULANG', 'DIRUJUK', 'MENINGGAL', 'PINDAH_ZONA')) default 'DIRAWAT',
  no_rm text not null,
  nama_pasien text not null,
  nik text not null default '',
  jenis_kelamin text not null check (jenis_kelamin in ('Laki-laki', 'Perempuan')),
  tanggal_lahir date not null,
  usia_thn integer not null default 0,
  kategori_usia text not null default 'Dewasa',
  jenis_jaminan text not null,
  asal_masuk text not null,
  asal_faskes text not null default 'Datang Sendiri',
  jenis_kunjungan text not null default 'Baru',
  status_pasien text not null default 'Non Infeksius',
  tgl_masuk date not null,
  jam_bed_ready text not null default '',
  jam_masuk text not null,
  durasi_transfer_menit integer,
  dpjp text not null,
  spesialisasi text not null default '',
  kode_icd10 text not null default '',
  diagnosis_masuk text not null default '',
  diagnosis_keluar text not null default '',
  kasus_tb text not null default 'Tidak',
  identifikasi_pasien text not null default 'Ya',
  skor_risiko_jatuh text not null default 'Rendah',
  asesmen_kep_selesai text not null default '',
  asesmen_medis_selesai text not null default '',
  status_asesmen_24j text not null default 'Menunggu',
  upaya_cegah_jatuh text not null default 'Ya',
  kejadian_jatuh_cacat text not null default 'Tidak',
  kejadian_hais text not null default 'Tidak',
  kejadian_ido text not null default 'Tidak',
  jenis_insiden text not null default 'Tidak Cedera',
  sasaran_keselamatan text not null default 'SKP 1 · Ketepatan Identifikasi Pasien',
  surveilance_ppi text not null default 'Tidak Ada',
  rencana_pulang boolean not null default false,
  tgl_keluar date,
  jam_acc_pulang text not null default '',
  jam_keluar text not null default '',
  durasi_dokumen_pulang_menit integer,
  cara_keluar text not null default '',
  kategori_meninggal text not null default '',
  lama_dirawat_los integer,
  alasan_rujuk text not null default '',
  alasan_aps text not null default '',
  catatan_klinis text not null default '',
  updated_at timestamptz not null default now()
);

create index if not exists idx_ranap_episodes_zona_tgl on public.ranap_episodes(kode_zona, tgl_masuk desc);
create index if not exists idx_ranap_episodes_status on public.ranap_episodes(status_rawat);
create index if not exists idx_ranap_episodes_norm on public.ranap_episodes(no_rm);

-- 3. LOG MUTU & VISITE HARIAN DPJP
create table if not exists public.ranap_quality_logs (
  id text primary key,
  tanggal date not null,
  periode_bulan text not null,
  kode_zona text not null check (kode_zona in ('Z01', 'Z02', 'Z03', 'Z04', 'Z05')),
  nama_zona text not null,
  episode_id text not null references public.ranap_episodes(id) on delete cascade,
  no_rm text not null,
  nama_pasien text not null,
  dpjp text not null,
  jam_visite text not null,
  visite_oleh text not null,
  status_visite text not null check (status_visite in ('Patuh', 'Tidak Patuh')),
  observasi_identifikasi text not null default 'Ya',
  observasi_jatuh text not null default 'Ya',
  petugas_pencatat text not null,
  created_at timestamptz not null default now()
);

create index if not exists idx_ranap_quality_tgl on public.ranap_quality_logs(kode_zona, tanggal desc);

-- 4. SENSUS HARIAN 3 SHIFT & MATRIKS KEPATUHAN
create table if not exists public.ranap_shift_census (
  id text primary key,
  tanggal date not null,
  periode_bulan text not null,
  periode_triwulan text not null,
  tahun integer not null,
  kode_zona text not null check (kode_zona in ('Z01', 'Z02', 'Z03', 'Z04', 'Z05')),
  nama_zona text not null,
  sif text not null check (sif in ('SIF 1', 'SIF 2', 'SIF 3')),
  petugas_pj text not null,
  pasien_awal integer not null default 0,
  pasien_masuk integer not null default 0,
  pindah_masuk integer not null default 0,
  pulang_hidup integer not null default 0,
  pulang_aps integer not null default 0,
  dirujuk integer not null default 0,
  meninggal_kurang48 integer not null default 0,
  meninggal_lebih48 integer not null default 0,
  pindah_keluar integer not null default 0,
  pasien_sisa_akhir integer not null default 0,
  nihil_mutasi boolean not null default false,
  status_konfirmasi text not null check (status_konfirmasi in ('Terkonfirmasi', 'Draft')) default 'Terkonfirmasi',
  catatan_operan text not null default '',
  timestamp_konfirmasi timestamptz not null default now(),
  unique (tanggal, kode_zona, sif)
);

-- 5. PENGATURAN TARGET EFISIENSI & MUTU RAWAT INAP
create table if not exists public.ranap_settings (
  id text primary key default 'DEFAULT',
  bor_min numeric(5,2) not null default 60,
  bor_max numeric(5,2) not null default 85,
  alos_min numeric(5,2) not null default 3,
  alos_max numeric(5,2) not null default 9,
  toi_min numeric(5,2) not null default 1,
  toi_max numeric(5,2) not null default 3,
  bto_min_thn numeric(6,2) not null default 40,
  bto_max_thn numeric(6,2) not null default 50,
  ndr_max_permil numeric(6,2) not null default 25,
  gdr_max_permil numeric(6,2) not null default 45,
  target_asesmen_24j numeric(5,2) not null default 100,
  target_visite numeric(5,2) not null default 80,
  target_jatuh numeric(5,2) not null default 100,
  target_identifikasi numeric(5,2) not null default 100,
  target_aps_max numeric(5,2) not null default 5,
  target_hais_max numeric(5,2) not null default 1.5,
  target_transfer_menit integer not null default 60,
  target_pulang_menit integer not null default 120,
  updated_at timestamptz not null default now()
);

-- ============================================================================
-- RLS & HAK AKSES (Hanya Admin/Manajemen/Unit RI untuk data pasien)
-- ============================================================================
create or replace function public.can_access_ranap()
returns boolean language sql stable security definer as $$
  select public.is_management_or_admin()
    or public.current_user_unit() in ('RI', 'IGD', 'VK', 'ICU', 'IBS');
$$;

create or replace function public.can_write_ranap()
returns boolean language sql stable security definer as $$
  select public.current_user_role() = 'SUPER_ADMIN'
    or (public.current_user_unit() = 'RI' and public.current_user_role() in ('KEPALA_UNIT', 'STAF_UNIT'));
$$;

create or replace function public.can_delete_ranap()
returns boolean language sql stable security definer as $$
  select public.current_user_role() = 'SUPER_ADMIN'
    or (public.current_user_unit() = 'RI' and public.current_user_role() = 'KEPALA_UNIT');
$$;

alter table public.ranap_beds enable row level security;
alter table public.ranap_episodes enable row level security;
alter table public.ranap_quality_logs enable row level security;
alter table public.ranap_shift_census enable row level security;
alter table public.ranap_settings enable row level security;

grant select, insert, update on public.ranap_beds to authenticated;
grant select, insert, update, delete on public.ranap_episodes to authenticated;
grant select, insert, update, delete on public.ranap_quality_logs to authenticated;
grant select, insert, update, delete on public.ranap_shift_census to authenticated;
grant select, insert, update on public.ranap_settings to authenticated;
grant execute on function public.can_access_ranap() to authenticated;
grant execute on function public.can_write_ranap() to authenticated;
grant execute on function public.can_delete_ranap() to authenticated;

drop policy if exists "ranap_beds_select" on public.ranap_beds;
create policy "ranap_beds_select" on public.ranap_beds for select to authenticated using (public.can_access_ranap());
drop policy if exists "ranap_beds_write" on public.ranap_beds;
create policy "ranap_beds_write" on public.ranap_beds for all to authenticated using (public.can_write_ranap()) with check (public.can_write_ranap());

drop policy if exists "ranap_episodes_select" on public.ranap_episodes;
create policy "ranap_episodes_select" on public.ranap_episodes for select to authenticated using (public.can_access_ranap());
drop policy if exists "ranap_episodes_insert" on public.ranap_episodes;
create policy "ranap_episodes_insert" on public.ranap_episodes for insert to authenticated with check (public.can_write_ranap());
drop policy if exists "ranap_episodes_update" on public.ranap_episodes;
create policy "ranap_episodes_update" on public.ranap_episodes for update to authenticated using (public.can_write_ranap()) with check (public.can_write_ranap());
drop policy if exists "ranap_episodes_delete" on public.ranap_episodes;
create policy "ranap_episodes_delete" on public.ranap_episodes for delete to authenticated using (public.can_delete_ranap());

drop policy if exists "ranap_quality_select" on public.ranap_quality_logs;
create policy "ranap_quality_select" on public.ranap_quality_logs for select to authenticated using (public.can_access_ranap());
drop policy if exists "ranap_quality_write" on public.ranap_quality_logs;
create policy "ranap_quality_write" on public.ranap_quality_logs for all to authenticated using (public.can_write_ranap()) with check (public.can_write_ranap());

drop policy if exists "ranap_census_select" on public.ranap_shift_census;
create policy "ranap_census_select" on public.ranap_shift_census for select to authenticated using (public.can_access_ranap());
drop policy if exists "ranap_census_write" on public.ranap_shift_census;
create policy "ranap_census_write" on public.ranap_shift_census for all to authenticated using (public.can_write_ranap()) with check (public.can_write_ranap());

drop policy if exists "ranap_settings_select" on public.ranap_settings;
create policy "ranap_settings_select" on public.ranap_settings for select to authenticated using (public.can_access_ranap());
drop policy if exists "ranap_settings_write" on public.ranap_settings;
create policy "ranap_settings_write" on public.ranap_settings for all to authenticated using (public.is_management_or_admin() or public.can_delete_ranap()) with check (public.is_management_or_admin() or public.can_delete_ranap());

-- ============================================================================
-- FUNGSI RPC PUBLIK LAYAR TV KETERSEDIAAN BED (ZERO-PII!)
-- Tidak pernah mengembalikan nama pasien, No. RM, NIK, DPJP, maupun diagnosis.
-- ============================================================================
create or replace function public.get_public_ranap_tv_summary()
returns table (
  id text,
  kode_zona text,
  nama_zona text,
  lantai text,
  peruntukan text,
  no_kamar text,
  no_bed text,
  kelas text,
  status_bed text,
  updated_at timestamptz
)
language sql
stable
security definer
set search_path = public
as $$
  select
    b.id,
    b.kode_zona,
    b.nama_zona,
    b.lantai,
    b.peruntukan,
    b.no_kamar,
    b.no_bed,
    b.kelas,
    b.status_bed,
    b.updated_at
  from public.ranap_beds b
  order by b.kode_zona, b.no_kamar, b.no_bed;
$$;

grant execute on function public.get_public_ranap_tv_summary() to anon, authenticated;

-- ============================================================================
-- SEED DEFAULT SETTINGS, 123 BED, DAN MASTER REFERENSI (ICD-10 + UHC)
-- ============================================================================
insert into public.ranap_settings (id) values ('DEFAULT') on conflict (id) do nothing;

do $$
declare
  v_seq integer := 0;
  v_b integer;
  v_room record;
begin
  for v_room in
    select * from (values
      -- Z01 Zona Fatmawati (17 bed)
      ('Z01','Zona Fatmawati','Lantai 3','KIA (Kebidanan & Kandungan)','ISOLASI-1','ISO',1),
      ('Z01','Zona Fatmawati','Lantai 3','KIA (Kebidanan & Kandungan)','ISOLASI-2','ISO',2),
      ('Z01','Zona Fatmawati','Lantai 3','KIA (Kebidanan & Kandungan)','301','Kelas 3',4),
      ('Z01','Zona Fatmawati','Lantai 3','KIA (Kebidanan & Kandungan)','302','Kelas 3',4),
      ('Z01','Zona Fatmawati','Lantai 3','KIA (Kebidanan & Kandungan)','303','Kelas 3',4),
      ('Z01','Zona Fatmawati','Lantai 3','KIA (Kebidanan & Kandungan)','304','Kelas 2',2),
      -- Z02 Zona Soekarni (17 bed)
      ('Z02','Zona Soekarni','Lantai 4','Dewasa Laki-laki (Bedah & Penyakit Dalam)','ISOLASI-1','ISO',1),
      ('Z02','Zona Soekarni','Lantai 4','Dewasa Laki-laki (Bedah & Penyakit Dalam)','ISOLASI-2','ISO',2),
      ('Z02','Zona Soekarni','Lantai 4','Dewasa Laki-laki (Bedah & Penyakit Dalam)','401','Kelas 2',2),
      ('Z02','Zona Soekarni','Lantai 4','Dewasa Laki-laki (Bedah & Penyakit Dalam)','402','Kelas 3',4),
      ('Z02','Zona Soekarni','Lantai 4','Dewasa Laki-laki (Bedah & Penyakit Dalam)','403','Kelas 3',4),
      ('Z02','Zona Soekarni','Lantai 4','Dewasa Laki-laki (Bedah & Penyakit Dalam)','404','Kelas 3',4),
      -- Z03 Zona Sutan Syahrir (32 bed)
      ('Z03','Zona Sutan Syahrir','Lantai 5','Anak (Pediatri)','ISOLASI-1','ISO',1),
      ('Z03','Zona Sutan Syahrir','Lantai 5','Anak (Pediatri)','ISOLASI-2','ISO',1),
      ('Z03','Zona Sutan Syahrir','Lantai 5','Anak (Pediatri)','501','Kelas 2',2),
      ('Z03','Zona Sutan Syahrir','Lantai 5','Anak (Pediatri)','502','Kelas 3',4),
      ('Z03','Zona Sutan Syahrir','Lantai 5','Anak (Pediatri)','503','Kelas 3',4),
      ('Z03','Zona Sutan Syahrir','Lantai 5','Anak (Pediatri)','504','Kelas 3',4),
      ('Z03','Zona Sutan Syahrir','Lantai 5','Anak (Pediatri)','505','Kelas 3',4),
      ('Z03','Zona Sutan Syahrir','Lantai 5','Anak (Pediatri)','506','Kelas 3',4),
      ('Z03','Zona Sutan Syahrir','Lantai 5','Anak (Pediatri)','507','Kelas 3',4),
      ('Z03','Zona Sutan Syahrir','Lantai 5','Anak (Pediatri)','508','Kelas 3',4),
      -- Z04 Zona Soekarno (26 bed)
      ('Z04','Zona Soekarno','Lantai 6','Bebas (VVIP, VIP, Kelas 1)','VVIP-1','VVIP',1),
      ('Z04','Zona Soekarno','Lantai 6','Bebas (VVIP, VIP, Kelas 1)','VVIP-2','VVIP',1),
      ('Z04','Zona Soekarno','Lantai 6','Bebas (VVIP, VIP, Kelas 1)','VIP-1','VIP',1),
      ('Z04','Zona Soekarno','Lantai 6','Bebas (VVIP, VIP, Kelas 1)','VIP-2','VIP',1),
      ('Z04','Zona Soekarno','Lantai 6','Bebas (VVIP, VIP, Kelas 1)','VIP-3','VIP',1),
      ('Z04','Zona Soekarno','Lantai 6','Bebas (VVIP, VIP, Kelas 1)','VIP-4','VIP',1),
      ('Z04','Zona Soekarno','Lantai 6','Bebas (VVIP, VIP, Kelas 1)','601','Kelas 1',2),
      ('Z04','Zona Soekarno','Lantai 6','Bebas (VVIP, VIP, Kelas 1)','602','Kelas 1',2),
      ('Z04','Zona Soekarno','Lantai 6','Bebas (VVIP, VIP, Kelas 1)','603','Kelas 1',2),
      ('Z04','Zona Soekarno','Lantai 6','Bebas (VVIP, VIP, Kelas 1)','604','Kelas 1',2),
      ('Z04','Zona Soekarno','Lantai 6','Bebas (VVIP, VIP, Kelas 1)','605','Kelas 1',2),
      ('Z04','Zona Soekarno','Lantai 6','Bebas (VVIP, VIP, Kelas 1)','606','Kelas 1',2),
      ('Z04','Zona Soekarno','Lantai 6','Bebas (VVIP, VIP, Kelas 1)','607','Kelas 1',2),
      ('Z04','Zona Soekarno','Lantai 6','Bebas (VVIP, VIP, Kelas 1)','608','Kelas 1',2),
      ('Z04','Zona Soekarno','Lantai 6','Bebas (VVIP, VIP, Kelas 1)','609','Kelas 1',2),
      ('Z04','Zona Soekarno','Lantai 6','Bebas (VVIP, VIP, Kelas 1)','610','Kelas 1',2),
      -- Z05 Zona M. Hatta (31 bed)
      ('Z05','Zona M. Hatta','Lantai 5','Dewasa Perempuan (Bedah & Penyakit Dalam)','ISOLASI-1','ISO',1),
      ('Z05','Zona M. Hatta','Lantai 5','Dewasa Perempuan (Bedah & Penyakit Dalam)','ISOLASI-2','ISO',4),
      ('Z05','Zona M. Hatta','Lantai 5','Dewasa Perempuan (Bedah & Penyakit Dalam)','510','Kelas 3',4),
      ('Z05','Zona M. Hatta','Lantai 5','Dewasa Perempuan (Bedah & Penyakit Dalam)','511','Kelas 3',4),
      ('Z05','Zona M. Hatta','Lantai 5','Dewasa Perempuan (Bedah & Penyakit Dalam)','512','Kelas 3',4),
      ('Z05','Zona M. Hatta','Lantai 5','Dewasa Perempuan (Bedah & Penyakit Dalam)','513','Kelas 3',4),
      ('Z05','Zona M. Hatta','Lantai 5','Dewasa Perempuan (Bedah & Penyakit Dalam)','514','Kelas 3',4),
      ('Z05','Zona M. Hatta','Lantai 5','Dewasa Perempuan (Bedah & Penyakit Dalam)','515','Kelas 3',4),
      ('Z05','Zona M. Hatta','Lantai 5','Dewasa Perempuan (Bedah & Penyakit Dalam)','516','Kelas 2',2)
    ) as t(kode_zona, nama_zona, lantai, peruntukan, no_kamar, kelas, jml_bed)
  loop
    for v_b in 1..v_room.jml_bed loop
      v_seq := v_seq + 1;
      insert into public.ranap_beds (id, kode_bed, kode_zona, nama_zona, lantai, peruntukan, no_kamar, no_bed, kelas, status_bed)
      values (
        v_room.kode_zona || '-' || v_room.no_kamar || '-B' || v_b,
        'RI-BED-' || lpad(v_seq::text, 3, '0'),
        v_room.kode_zona,
        v_room.nama_zona,
        v_room.lantai,
        v_room.peruntukan,
        v_room.no_kamar,
        'Bed ' || v_b,
        v_room.kelas,
        'READY'
      ) on conflict (id) do nothing;
    end loop;
  end loop;
end $$;

-- Sinkronisasi 25 ICD-10 tersering & jaminan UHC / Karawang Sehat ke public.master_data (menggunakan kolom terverifikasi: kategori & atribut)
insert into public.master_data (id, kategori, unit_code, kode, nama, atribut, status_aktif) values
  ('RI-JAM-001', 'REFERENSI', 'RI', 'JAMINAN-UHC', 'UHC / Karawang Sehat', '{"grup":"JAMINAN","keterangan":"Pemda Karawang"}'::jsonb, true),
  ('RI-JAM-002', 'REFERENSI', 'RI', 'JAMINAN-JR', 'Jasa Raharja', '{"grup":"JAMINAN","keterangan":"Kecelakaan"}'::jsonb, true),
  ('RI-ICD-A91', 'REFERENSI', 'RI', 'A91', 'Dengue Haemorrhagic Fever (DHF)', '{"grup":"ICD10","spesialisasi":"Anak / Penyakit Dalam"}'::jsonb, true),
  ('RI-ICD-A01.0', 'REFERENSI', 'RI', 'A01.0', 'Demam Tifoid (Typhoid Fever)', '{"grup":"ICD10","spesialisasi":"Anak / Penyakit Dalam"}'::jsonb, true),
  ('RI-ICD-J18.0', 'REFERENSI', 'RI', 'J18.0', 'Bronkopneumonia', '{"grup":"ICD10","spesialisasi":"Anak / Penyakit Dalam"}'::jsonb, true),
  ('RI-ICD-A09', 'REFERENSI', 'RI', 'A09', 'Gastroenteritis Akut (GEA) dengan Dehidrasi', '{"grup":"ICD10","spesialisasi":"Anak / Penyakit Dalam"}'::jsonb, true),
  ('RI-ICD-K30', 'REFERENSI', 'RI', 'K30', 'Dispepsia Fungsional / Sindrom Dispepsia', '{"grup":"ICD10","spesialisasi":"Penyakit Dalam"}'::jsonb, true),
  ('RI-ICD-I10', 'REFERENSI', 'RI', 'I10', 'Hipertensi Esensial / Urgensi', '{"grup":"ICD10","spesialisasi":"Penyakit Dalam"}'::jsonb, true),
  ('RI-ICD-E11', 'REFERENSI', 'RI', 'E11', 'Diabetes Melitus Tipe 2', '{"grup":"ICD10","spesialisasi":"Penyakit Dalam"}'::jsonb, true),
  ('RI-ICD-O80', 'REFERENSI', 'RI', 'O80', 'Partus Spontan Tunggal', '{"grup":"ICD10","spesialisasi":"Kebidanan & Kandungan"}'::jsonb, true),
  ('RI-ICD-O82', 'REFERENSI', 'RI', 'O82', 'Persalinan Sectio Caesarea (SC)', '{"grup":"ICD10","spesialisasi":"Kebidanan & Kandungan"}'::jsonb, true),
  ('RI-ICD-O14', 'REFERENSI', 'RI', 'O14', 'Preeklampsia Berat (PEB)', '{"grup":"ICD10","spesialisasi":"Kebidanan & Kandungan"}'::jsonb, true),
  ('RI-ICD-O21', 'REFERENSI', 'RI', 'O21', 'Hiperemesis Gravidarum', '{"grup":"ICD10","spesialisasi":"Kebidanan & Kandungan"}'::jsonb, true),
  ('RI-ICD-O03', 'REFERENSI', 'RI', 'O03', 'Abortus Inkomplit / Spontan', '{"grup":"ICD10","spesialisasi":"Kebidanan & Kandungan"}'::jsonb, true),
  ('RI-ICD-K35', 'REFERENSI', 'RI', 'K35', 'Apendisitis Akut', '{"grup":"ICD10","spesialisasi":"Bedah"}'::jsonb, true),
  ('RI-ICD-K40', 'REFERENSI', 'RI', 'K40', 'Hernia Inguinalis', '{"grup":"ICD10","spesialisasi":"Bedah"}'::jsonb, true),
  ('RI-ICD-A15', 'REFERENSI', 'RI', 'A15', 'Tuberkulosis (TB) Paru Terkonfirmasi', '{"grup":"ICD10","spesialisasi":"Penyakit Dalam"}'::jsonb, true),
  ('RI-ICD-N39.0', 'REFERENSI', 'RI', 'N39.0', 'Infeksi Saluran Kemih (ISK)', '{"grup":"ICD10","spesialisasi":"Penyakit Dalam / Anak"}'::jsonb, true),
  ('RI-ICD-R56.0', 'REFERENSI', 'RI', 'R56.0', 'Kejang Demam Sederhana / Kompleks', '{"grup":"ICD10","spesialisasi":"Anak"}'::jsonb, true),
  ('RI-ICD-J45', 'REFERENSI', 'RI', 'J45', 'Asma Bronkial Eksaserbasi Akut', '{"grup":"ICD10","spesialisasi":"Anak / Penyakit Dalam"}'::jsonb, true),
  ('RI-ICD-I50', 'REFERENSI', 'RI', 'I50', 'Gagal Jantung Kongestif (CHF)', '{"grup":"ICD10","spesialisasi":"Penyakit Dalam"}'::jsonb, true),
  ('RI-ICD-I63', 'REFERENSI', 'RI', 'I63', 'Stroke Iskemik / Infark Serebri', '{"grup":"ICD10","spesialisasi":"Penyakit Dalam"}'::jsonb, true),
  ('RI-ICD-N18', 'REFERENSI', 'RI', 'N18', 'Penyakit Ginjal Kronis (CKD)', '{"grup":"ICD10","spesialisasi":"Penyakit Dalam"}'::jsonb, true),
  ('RI-ICD-D64.9', 'REFERENSI', 'RI', 'D64.9', 'Anemia Berat', '{"grup":"ICD10","spesialisasi":"Penyakit Dalam / Obgyn"}'::jsonb, true),
  ('RI-ICD-L02', 'REFERENSI', 'RI', 'L02', 'Abses Kutis / Selulitis', '{"grup":"ICD10","spesialisasi":"Bedah"}'::jsonb, true),
  ('RI-ICD-S06', 'REFERENSI', 'RI', 'S06', 'Cedera Kepala Ringan / Sedang', '{"grup":"ICD10","spesialisasi":"Bedah"}'::jsonb, true),
  ('RI-ICD-K80', 'REFERENSI', 'RI', 'K80', 'Kolelitiasis / Kolesistitis Akut', '{"grup":"ICD10","spesialisasi":"Bedah / Penyakit Dalam"}'::jsonb, true)
on conflict (id) do nothing;

-- Audit triggers & Realtime
drop trigger if exists trg_audit_ranap_episodes on public.ranap_episodes;
create trigger trg_audit_ranap_episodes
  after insert or update or delete on public.ranap_episodes
  for each row execute function public.log_table_audit();

alter publication supabase_realtime add table public.ranap_beds;
alter publication supabase_realtime add table public.ranap_episodes;
alter publication supabase_realtime add table public.ranap_shift_census;
