-- ============================================================================
-- SIM-YANMED & PENUNJANG — RSUD RENGASDENGKLOK
-- Skema Database Produksi Supabase (PostgreSQL + RLS + Trigger Audit Log + Realtime)
-- Jalankan seluruh skrip ini di Supabase Dashboard -> SQL Editor
-- ============================================================================

create extension if not exists pgcrypto;

-- 1. MASTER 15 UNIT PELAYANAN MEDIS & PENUNJANG MEDIS
create table if not exists public.units (
  code text primary key,
  name text not null,
  short_name text not null,
  category text not null check (category in ('Pelayanan Medis', 'Penunjang Medis')),
  sla_label text not null,
  sla_max_minutes integer not null default 60,
  target_percent numeric(5,2) not null default 85,
  secondary_metric_label text,
  secondary_target_percent numeric(5,2),
  created_at timestamptz not null default now()
);

-- 2. PROFIL PENGGUNA (TERHUBUNG KE SUPABASE AUTH)
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  username text unique not null,
  nama_lengkap text not null,
  jabatan text not null default '',
  nip_str text,
  role text not null check (role in ('SUPER_ADMIN', 'MANAJEMEN', 'KA_INSTALASI', 'KEPALA_UNIT', 'MOD', 'STAF_UNIT')) default 'STAF_UNIT',
  unit_code text not null default 'RAD',
  rajal_poli_scope jsonb default null,
  status_aktif boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 3. MATRIKS HAK AKSES DINAMIS (RBAC)
create table if not exists public.role_permissions (
  role text primary key check (role in ('SUPER_ADMIN', 'MANAJEMEN', 'KA_INSTALASI', 'KEPALA_UNIT', 'MOD', 'STAF_UNIT')),
  dashboard boolean not null default true,
  input_data boolean not null default false,
  edit_data boolean not null default false,
  hapus_data boolean not null default false,
  verifikasi_hasil boolean not null default false,
  integrasi_rujukan boolean not null default true,
  generate_laporan boolean not null default false,
  master_data boolean not null default false,
  audit_log boolean not null default false,
  manajemen_user_role boolean not null default false,
  akses_lintas_unit boolean not null default false,
  updated_at timestamptz not null default now()
);

-- 4. TRANSAKSI LAYANAN LINTAS 15 UNIT (RADIOLOGI + 14 UNIT LAIN)
create table if not exists public.service_records (
  id text primary key,
  unit_code text not null references public.units(code),
  timestamp_input text not null,
  tanggal_masuk date not null,
  periode_bulan text not null,
  periode_triwulan text not null,
  tahun integer not null,
  sif text not null check (sif in ('SIF 1', 'SIF 2', 'SIF 3')),
  petugas text not null,
  dpjp text not null,
  no_rm text not null,
  nama_pasien text not null,
  asal_pasien text not null,
  jenis_kelamin text not null check (jenis_kelamin in ('Laki-laki', 'Perempuan')),
  tanggal_lahir date not null,
  usia_thn integer not null default 0,
  usia_bln integer not null default 0,
  usia_hari integer not null default 0,
  kategori_usia text not null,
  jenis_jaminan text not null,
  modalitas text not null,
  jenis_pemeriksaan text not null,
  prioritas text not null check (prioritas in ('Normal', 'Cito', 'Kritis')) default 'Normal',
  is_thorax boolean not null default false,
  jumlah_ekspose integer not null default 1,
  dosis_mgy numeric(6,2) not null default 0,
  status_film text not null default 'Tanpa Film (Digital)',
  ukuran_film text not null default 'Tidak Cetak',
  jml_film_terpakai integer not null default 0,
  jml_film_ditolak integer not null default 0,
  alasan_reject text default '',
  waktu_daftar text not null,
  waktu_foto_selesai text not null,
  waktu_ekspertise text default '',
  durasi_menit integer,
  status_waktu_tunggu text not null,
  catatan_klinis text default '',
  nilai_tambahan text default '',
  referral_id text,
  unit_payload jsonb not null default '{}'::jsonb,
  created_by uuid references auth.users(id),
  updated_by text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_service_records_unit_date on public.service_records(unit_code, tanggal_masuk desc);
create index if not exists idx_service_records_periode on public.service_records(periode_bulan, tahun);
create index if not exists idx_service_records_norm on public.service_records(no_rm);

-- 5. RUJUKAN & INTEGRASI ANTAR UNIT
create table if not exists public.cross_unit_referrals (
  id text primary key,
  from_unit text not null references public.units(code),
  to_unit text not null references public.units(code),
  no_rm text not null,
  nama_pasien text not null,
  dpjp text not null,
  prioritas text not null check (prioritas in ('Normal', 'Cito', 'Kritis')) default 'Normal',
  tindakan_diminta text not null,
  catatan_klinis text default '',
  status text not null check (status in ('Menunggu', 'Diproses', 'Selesai')) default 'Menunggu',
  record_id text references public.service_records(id) on delete set null,
  created_by text not null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- 6. MASTER DATA (146 PEMERIKSAAN RADIOLOGI, DOKTER, PETUGAS, MODALITAS)
create table if not exists public.master_data (
  id text primary key,
  kategori text not null check (kategori in ('PEMERIKSAAN', 'DOKTER', 'STAFF', 'MODALITAS', 'REFERENSI', 'TARGET_MUTU')),
  unit_code text not null default 'ALL',
  kode text not null,
  nama text not null,
  atribut jsonb not null default '{}'::jsonb,
  status_aktif boolean not null default true,
  updated_at timestamptz not null default now()
);

-- 7. NOTIFIKASI REAL-TIME
create table if not exists public.notifications (
  id text primary key,
  title text not null,
  message text not null,
  severity text not null check (severity in ('info', 'warning', 'critical', 'success')) default 'info',
  category text not null check (category in ('laporan', 'rujukan', 'sla', 'ekspertise', 'audit')),
  target_unit text not null default 'ALL',
  actor_name text not null,
  read_by jsonb not null default '[]'::jsonb,
  related_id text,
  created_at timestamptz not null default now()
);

-- 8. AUDIT LOG (APPEND-ONLY UNTUK SETIAP INSERT / UPDATE / DELETE)
create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  timestamp timestamptz not null default now(),
  action text not null check (action in ('INSERT', 'UPDATE', 'DELETE', 'LOGIN', 'EXPORT', 'RBAC')),
  entity text not null,
  entity_id text not null,
  unit_code text not null default 'ALL',
  actor_id uuid references auth.users(id),
  actor_username text not null,
  actor_name text not null,
  actor_role text not null,
  summary text not null,
  old_data jsonb,
  new_data jsonb
);

create index if not exists idx_audit_logs_time on public.audit_logs(timestamp desc);
create index if not exists idx_audit_logs_unit on public.audit_logs(unit_code);

-- 9. LOG GENERATE LAPORAN (PDF / PPTX / EXCEL)
create table if not exists public.report_logs (
  id text primary key,
  timestamp timestamptz not null default now(),
  format text not null check (format in ('PDF', 'PPTX', 'EXCEL')),
  unit_scope text not null default 'ALL',
  periode_tipe text not null,
  periode_label text not null,
  total_pasien integer not null default 0,
  capaian_mutu numeric(6,2) not null default 0,
  angka_reject numeric(6,2) not null default 0,
  pembuat text not null
);

-- ============================================================================
-- HELPER ROLE & ROW LEVEL SECURITY (RLS)
-- ============================================================================
create or replace function public.current_user_role()
returns text language sql stable security definer as $$
  select role from public.profiles where id = auth.uid() limit 1;
$$;

create or replace function public.current_user_unit()
returns text language sql stable security definer as $$
  select unit_code from public.profiles where id = auth.uid() limit 1;
$$;

create or replace function public.is_management_or_admin()
returns boolean language sql stable security definer as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid() and role in ('SUPER_ADMIN', 'MANAJEMEN') and status_aktif = true
  );
$$;

alter table public.units enable row level security;
alter table public.profiles enable row level security;
alter table public.role_permissions enable row level security;
alter table public.service_records enable row level security;
alter table public.cross_unit_referrals enable row level security;
alter table public.master_data enable row level security;
alter table public.notifications enable row level security;
alter table public.audit_logs enable row level security;
alter table public.report_logs enable row level security;

-- Grant akses level tabel (wajib pada project Supabase terbaru agar RLS dievaluasi)
grant usage on schema public to anon, authenticated, service_role;
grant select on public.units to authenticated;
grant select, insert, update, delete on public.profiles to authenticated, service_role;
grant select, update on public.role_permissions to authenticated;
grant select on public.role_permissions to service_role;
grant select, insert, update, delete on public.service_records to authenticated;
grant select, insert, update, delete on public.cross_unit_referrals to authenticated;
grant select, insert, update, delete on public.master_data to authenticated;
grant select, insert, update on public.notifications to authenticated;
grant select, insert on public.audit_logs to authenticated, service_role;
grant select, insert on public.report_logs to authenticated;
grant execute on function public.current_user_role() to authenticated;
grant execute on function public.current_user_unit() to authenticated;
grant execute on function public.is_management_or_admin() to authenticated;

-- Units & Master Data: terbaca semua user login, diubah Admin/Manajemen/Kepala Unit
create policy "units_read" on public.units for select to authenticated using (true);
create policy "master_read" on public.master_data for select to authenticated using (true);
create policy "master_write" on public.master_data for all to authenticated
  using (public.is_management_or_admin() or (public.current_user_role() in ('KEPALA_UNIT', 'KA_INSTALASI') and unit_code = public.current_user_unit()))
  with check (public.is_management_or_admin() or (public.current_user_role() in ('KEPALA_UNIT', 'KA_INSTALASI') and unit_code = public.current_user_unit()));

-- Profiles: user membaca profil sendiri, Manajemen/Admin baca semua
create policy "profiles_read" on public.profiles for select to authenticated
  using (id = auth.uid() or public.is_management_or_admin());
create policy "profiles_self_update" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());
create policy "profiles_admin_write" on public.profiles for all to authenticated
  using (public.is_management_or_admin()) with check (public.is_management_or_admin());

-- Guard kolom hak akses agar user biasa tidak dapat mengubah role/unit/username/status sendiri
create or replace function public.guard_profile_privileged_columns()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  if auth.uid() is not null and not public.is_management_or_admin() then
    if new.role is distinct from old.role
       or new.unit_code is distinct from old.unit_code
       or new.username is distinct from old.username
       or new.status_aktif is distinct from old.status_aktif
       or new.rajal_poli_scope is distinct from old.rajal_poli_scope then
      raise exception 'Hanya Super Admin / Manajemen yang dapat mengubah username, role, unit, cakupan poli, atau status aktif.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_profile_privileged_columns on public.profiles;
create trigger trg_guard_profile_privileged_columns
  before update on public.profiles
  for each row execute function public.guard_profile_privileged_columns();

-- Role Permissions
create policy "rbac_read" on public.role_permissions for select to authenticated using (true);
create policy "rbac_write" on public.role_permissions for all to authenticated
  using (public.is_management_or_admin()) with check (public.is_management_or_admin());

-- Service Records: isolasi ketat per unit, kecuali Manajemen, Super Admin & MOD
create policy "records_select" on public.service_records for select to authenticated
  using (public.is_management_or_admin() or public.current_user_role() = 'MOD' or unit_code = public.current_user_unit());
create policy "records_insert" on public.service_records for insert to authenticated
  with check (public.is_management_or_admin() or public.current_user_role() = 'MOD' or (unit_code = public.current_user_unit() and public.current_user_role() in ('KEPALA_UNIT', 'KA_INSTALASI', 'STAF_UNIT')));
create policy "records_update" on public.service_records for update to authenticated
  using (public.is_management_or_admin() or public.current_user_role() = 'MOD' or unit_code = public.current_user_unit())
  with check (public.is_management_or_admin() or public.current_user_role() = 'MOD' or unit_code = public.current_user_unit());
create policy "records_delete" on public.service_records for delete to authenticated
  using (public.is_management_or_admin() or (unit_code = public.current_user_unit() and public.current_user_role() in ('KEPALA_UNIT', 'KA_INSTALASI')));

-- Cross-unit Referrals: pengirim, penerima, atau Manajemen/Admin/MOD
create policy "referrals_select" on public.cross_unit_referrals for select to authenticated
  using (public.is_management_or_admin() or public.current_user_role() = 'MOD' or from_unit = public.current_user_unit() or to_unit = public.current_user_unit());
create policy "referrals_insert" on public.cross_unit_referrals for insert to authenticated
  with check (public.is_management_or_admin() or public.current_user_role() = 'MOD' or from_unit = public.current_user_unit());
create policy "referrals_update" on public.cross_unit_referrals for update to authenticated
  using (public.is_management_or_admin() or public.current_user_role() = 'MOD' or from_unit = public.current_user_unit() or to_unit = public.current_user_unit());

-- Notifications
create policy "notif_select" on public.notifications for select to authenticated
  using (public.is_management_or_admin() or public.current_user_role() = 'MOD' or target_unit = 'ALL' or target_unit = public.current_user_unit());
create policy "notif_insert" on public.notifications for insert to authenticated with check (true);
create policy "notif_update" on public.notifications for update to authenticated
  using (public.is_management_or_admin() or public.current_user_role() = 'MOD' or target_unit = 'ALL' or target_unit = public.current_user_unit());

-- Audit Logs: APPEND-ONLY (tidak dapat diubah/dihapus dari aplikasi)
create policy "audit_select" on public.audit_logs for select to authenticated
  using (public.is_management_or_admin() or public.current_user_role() = 'MOD' or (public.current_user_role() in ('KEPALA_UNIT', 'KA_INSTALASI') and unit_code = public.current_user_unit()));
create policy "audit_insert" on public.audit_logs for insert to authenticated with check (true);

-- Report Logs
create policy "report_logs_select" on public.report_logs for select to authenticated
  using (public.is_management_or_admin() or public.current_user_role() = 'MOD' or unit_scope = public.current_user_unit());
create policy "report_logs_insert" on public.report_logs for insert to authenticated with check (true);

-- ============================================================================
-- TRIGGER AUDIT LOG OTOMATIS (INSERT / UPDATE / DELETE)
-- ============================================================================
create or replace function public.log_table_audit()
returns trigger language plpgsql security definer as $$
declare
  v_user public.profiles%rowtype;
  v_action text := tg_op;
  v_entity_id text;
  v_unit text := 'ALL';
begin
  select * into v_user from public.profiles where id = auth.uid() limit 1;
  if tg_op = 'DELETE' then
    v_entity_id := old.id::text;
    if to_jsonb(old) ? 'unit_code' then v_unit := coalesce(old.unit_code, 'ALL'); end if;
  else
    v_entity_id := new.id::text;
    if to_jsonb(new) ? 'unit_code' then v_unit := coalesce(new.unit_code, 'ALL'); end if;
  end if;

  insert into public.audit_logs(
    action, entity, entity_id, unit_code, actor_id, actor_username, actor_name, actor_role, summary, old_data, new_data
  ) values (
    v_action,
    tg_table_name,
    v_entity_id,
    v_unit,
    auth.uid(),
    coalesce(v_user.username, 'system'),
    coalesce(v_user.nama_lengkap, 'System Trigger'),
    coalesce(v_user.role, 'SUPER_ADMIN'),
    tg_op || ' pada tabel ' || tg_table_name || ' (' || v_entity_id || ')',
    case when tg_op in ('UPDATE', 'DELETE') then to_jsonb(old) else null end,
    case when tg_op in ('INSERT', 'UPDATE') then to_jsonb(new) else null end
  );
  return coalesce(new, old);
end;
$$;

drop trigger if exists trg_audit_service_records on public.service_records;
create trigger trg_audit_service_records
  after insert or update or delete on public.service_records
  for each row execute function public.log_table_audit();

drop trigger if exists trg_audit_referrals on public.cross_unit_referrals;
create trigger trg_audit_referrals
  after insert or update or delete on public.cross_unit_referrals
  for each row execute function public.log_table_audit();

-- ============================================================================
-- AKTIFKAN SUPABASE REALTIME
-- ============================================================================
alter publication supabase_realtime add table public.service_records;
alter publication supabase_realtime add table public.cross_unit_referrals;
alter publication supabase_realtime add table public.notifications;
alter publication supabase_realtime add table public.audit_logs;

-- ============================================================================
-- SEED AWAL 15 UNIT & RBAC
-- ============================================================================
insert into public.units (code, name, short_name, category, sla_label, sla_max_minutes, target_percent) values
  ('RAD', 'Instalasi Radiologi', 'Radiologi', 'Penunjang Medis', 'Waktu Tunggu Foto Thorax (<=180 mnt)', 180, 80),
  ('LAB', 'Instalasi Laboratorium', 'Laboratorium', 'Penunjang Medis', 'TAT Hasil Darah Rutin / Cito (<=60 mnt)', 60, 85),
  ('FAR', 'Instalasi Farmasi', 'Farmasi', 'Penunjang Medis', 'Waktu Tunggu Obat Jadi (<=30 mnt)', 30, 80),
  ('GIZ', 'Instalasi Gizi', 'Gizi', 'Penunjang Medis', 'Ketepatan Distribusi Diet (<=45 mnt)', 45, 90),
  ('REH', 'Rehabilitasi Medik', 'Rehab Medik', 'Penunjang Medis', 'Waktu Tunggu Terapi (<=60 mnt)', 60, 85),
  ('BDR', 'Bank Darah (BDRS)', 'BDRS', 'Penunjang Medis', 'Waktu Siap Darah Cito (<=60 mnt)', 60, 90),
  ('RM',  'Instalasi Rekam Medis', 'Rekam Medis', 'Penunjang Medis', 'Penyediaan Berkas RM Rajal (<=10 mnt)', 10, 90),
  ('CSSD','Instalasi CSSD', 'CSSD', 'Penunjang Medis', 'Siklus Sterilisasi Set (<=120 mnt)', 120, 95),
  ('PJZ', 'Pemulasaraan Jenazah', 'Jenazah', 'Penunjang Medis', 'Waktu Respon Penjemputan (<=30 mnt)', 30, 95),
  ('IGD', 'Instalasi Gawat Darurat (IGD)', 'IGD', 'Pelayanan Medis', 'Waktu Tanggap Dokter (<=5 mnt)', 5, 95),
  ('RJ',  'Instalasi Rawat Jalan', 'Rawat Jalan', 'Pelayanan Medis', 'Waktu Tunggu Poli (<=60 mnt)', 60, 80),
  ('RI',  'Instalasi Rawat Inap', 'Rawat Inap', 'Pelayanan Medis', 'Waktu Transfer Pasien Baru (<=60 mnt)', 60, 85),
  ('ICU', 'ICU / PICU / NICU', 'ICU/PICU/NICU', 'Pelayanan Medis', 'Waktu Respon Tim Kritis (<=10 mnt)', 10, 95),
  ('IBS', 'Kamar Operasi (IBS)', 'IBS / OK', 'Pelayanan Medis', 'Ketepatan Mulai Operasi (<=30 mnt)', 30, 85),
  ('VK',  'Ruang Bersalin (VK / Kebidanan)', 'VK / Kebidanan', 'Pelayanan Medis', 'Respon Maternitas (<=10 mnt)', 10, 95)
on conflict (code) do nothing;

insert into public.role_permissions (role, dashboard, input_data, edit_data, hapus_data, verifikasi_hasil, integrasi_rujukan, generate_laporan, master_data, audit_log, manajemen_user_role, akses_lintas_unit) values
  ('SUPER_ADMIN',  true, true, true, true, true, true, true, true, true, true, true),
  ('MANAJEMEN',    true, false, false, false, false, true, true, true, true, true, true),
  ('KA_INSTALASI', true, true, true, true, true, true, true, true, true, false, false),
  ('KEPALA_UNIT',  true, true, true, true, true, true, true, true, true, false, false),
  ('MOD',          true, true, true, false, true, true, true, false, true, false, true),
  ('STAF_UNIT',    true, true, true, false, true, true, false, false, false, false, false)
on conflict (role) do nothing;
