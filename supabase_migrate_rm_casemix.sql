-- ============================================================================
-- MIGRASI MODUL REKAM MEDIS (RM) — KODING & KLAIM TERPADU
-- RSUD RENGASDENGKLOK (Supabase UtiYanmed)
-- Jalankan sekali di Supabase SQL Editor (aman dijalankan ulang / idempoten).
-- Fokus: antrean Belum Dicoding & Sudah Dicoding, Pending Tahap 1 & 2,
-- Kunci Periode Bulanan (khusus SUPER_ADMIN), tanpa verifikasi berkas & tanpa PDF.
-- Tidak menyimpan password, kredensial eksternal, atau tautan Google Drive.
-- ============================================================================

-- 1. Tabel Klaim Rawat Inap
create table if not exists public.rm_claims_inap (
  id text primary key,
  no_sep text not null default '-',
  parent_sep text not null default '',
  nama_pasien text not null,
  no_rm text not null default '',
  hak_kelas text not null default '',
  nama_ruangan text not null default '',
  nomor_kamar text not null default '',
  kelas_rawat text not null default '',
  tanggal_registrasi text not null default '',
  tanggal_pulang text not null default '',
  tanggal_acuan_klaim text not null default '',
  period_ym text not null default '',
  nama_dpjp text not null default '',
  icd_10 text not null default '',
  icd_9 text not null default '',
  tarif_inacbg numeric not null default 0 check (tarif_inacbg >= 0),
  status_pending text not null default 'Tidak' check (status_pending in ('Ya', 'Tidak')),
  alasan_pending text not null default '',
  rujuk_eksternal text not null default 'Tidak' check (rujuk_eksternal in ('Ya', 'Tidak')),
  rs_rujukan text not null default '',
  tindak_lanjut text not null default '',
  status_koding text not null default 'Belum' check (status_koding in ('Sudah', 'Belum')),
  status_akhir text not null default 'BELUM LENGKAP' check (status_akhir in ('LENGKAP', 'BELUM LENGKAP', 'PENDING')),
  is_bayi_sehat boolean not null default false,
  is_konsul_internal boolean not null default false,
  jenis_kelamin text not null default '',
  tanggal_lahir text not null default '',
  usia_pasien text not null default '',
  catatan text not null default '',
  source_import text not null default 'Input Manual',
  updated_by text not null default '',
  updated_at timestamptz not null default now()
);

alter table public.rm_claims_inap add column if not exists parent_sep text not null default '';
alter table public.rm_claims_inap add column if not exists tindak_lanjut text not null default '';
alter table public.rm_claims_inap add column if not exists is_konsul_internal boolean not null default false;

create index if not exists idx_rm_inap_period_koding on public.rm_claims_inap(period_ym, status_koding);
create index if not exists idx_rm_inap_sep on public.rm_claims_inap(no_sep);
create index if not exists idx_rm_inap_rm on public.rm_claims_inap(no_rm);

-- 2. Tabel Klaim Rawat Jalan & IGD
create table if not exists public.rm_claims_jalan (
  id text primary key,
  no_sep text not null default '-',
  parent_sep text not null default '',
  nama_pasien text not null,
  no_rm text not null default '',
  jenis_layanan text not null default 'Poli Umum',
  tanggal_registrasi text not null default '',
  tanggal_acuan_klaim text not null default '',
  period_ym text not null default '',
  dpjp text not null default '',
  icd_10 text not null default '',
  icd_9 text not null default '',
  tarif_inacbg numeric not null default 0 check (tarif_inacbg >= 0),
  status_pending text not null default 'Tidak' check (status_pending in ('Ya', 'Tidak')),
  alasan_pending text not null default '',
  rujuk_eksternal text not null default 'Tidak' check (rujuk_eksternal in ('Ya', 'Tidak')),
  rs_rujukan text not null default '',
  tindak_lanjut text not null default '',
  status_koding text not null default 'Belum' check (status_koding in ('Sudah', 'Belum')),
  ket_tidak_lengkap text not null default '',
  status_akhir text not null default 'BELUM LENGKAP' check (status_akhir in ('LENGKAP', 'BELUM LENGKAP', 'PENDING')),
  is_konsul_internal boolean not null default false,
  masuk_ranap_excluded boolean not null default false,
  jenis_kelamin text not null default '',
  tanggal_lahir text not null default '',
  usia_pasien text not null default '',
  catatan text not null default '',
  source_import text not null default 'Input Manual',
  updated_by text not null default '',
  updated_at timestamptz not null default now()
);

create index if not exists idx_rm_jalan_period_koding on public.rm_claims_jalan(period_ym, status_koding);
create index if not exists idx_rm_jalan_sep on public.rm_claims_jalan(no_sep);
create index if not exists idx_rm_jalan_rm on public.rm_claims_jalan(no_rm);

-- 3. Tabel Klaim Pending (Tahap 1 & Tahap 2 — terpisah dari klaim reguler)
create table if not exists public.rm_claims_pending (
  id text primary key,
  tahap text not null default 'Tahap_1' check (tahap in ('Tahap_1', 'Tahap_2')),
  jenis_layanan text not null default 'Rawat Inap' check (jenis_layanan in ('Rawat Inap', 'Rawat Jalan')),
  no_sep text not null default '-',
  nama_pasien text not null,
  no_rm text not null default '',
  nama_ruangan text not null default '',
  tanggal_registrasi text not null default '',
  tanggal_pulang text not null default '',
  tanggal_acuan_klaim text not null default '',
  period_ym text not null default '',
  nama_dpjp text not null default '',
  icd_10_asal text not null default '',
  icd_9_asal text not null default '',
  tarif_asal numeric not null default 0 check (tarif_asal >= 0),
  icd_10 text not null default '',
  icd_9 text not null default '',
  tarif_inacbg numeric not null default 0 check (tarif_inacbg >= 0),
  alasan_pending text not null default '',
  status_revisi text not null default '',
  status_koding text not null default 'Belum' check (status_koding in ('Sudah', 'Belum')),
  selesai_revisi boolean not null default false,
  catatan text not null default '',
  updated_by text not null default '',
  updated_at timestamptz not null default now()
);

create index if not exists idx_rm_pending_tahap_period on public.rm_claims_pending(tahap, period_ym);
create index if not exists idx_rm_pending_sep on public.rm_claims_pending(no_sep);

-- 4. Tabel Kunci Periode Bulanan (Khusus SUPER_ADMIN)
create table if not exists public.rm_data_locks (
  lock_id text primary key,
  module_scope text not null default 'ALL' check (module_scope in ('ALL', 'CBGS_REGULER', 'PENDING_1', 'PENDING_2')),
  period_ym text not null,
  is_locked boolean not null default true,
  reason text not null default '',
  locked_by text not null default '',
  locked_at timestamptz not null default now()
);

create index if not exists idx_rm_locks_period on public.rm_data_locks(period_ym, is_locked);

-- 5. Helper Keamanan RBAC Modul RM
create or replace function public.can_access_rm()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and status_aktif = true
      and (
        unit_code in ('ALL', 'RM')
        or role in ('SUPER_ADMIN', 'MANAJEMEN')
      )
  );
$$;

create or replace function public.can_write_rm()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and status_aktif = true
      and (
        unit_code = 'RM'
        or role in ('SUPER_ADMIN', 'MANAJEMEN')
      )
  );
$$;

create or replace function public.can_delete_rm()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and status_aktif = true
      and (
        role in ('SUPER_ADMIN', 'MANAJEMEN')
        or (unit_code = 'RM' and role = 'KEPALA_UNIT')
      )
  );
$$;

create or replace function public.is_rm_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.profiles
    where id = auth.uid()
      and status_aktif = true
      and role = 'SUPER_ADMIN'
  );
$$;

create or replace function public.is_rm_period_locked(p_scope text, p_period_ym text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.rm_data_locks
    where is_locked = true
      and period_ym = p_period_ym
      and (module_scope = 'ALL' or module_scope = p_scope)
  );
$$;

-- 6. Aktifkan Row Level Security (RLS)
alter table public.rm_claims_inap enable row level security;
alter table public.rm_claims_jalan enable row level security;
alter table public.rm_claims_pending enable row level security;
alter table public.rm_data_locks enable row level security;

-- Policies rm_claims_inap
drop policy if exists rm_inap_select on public.rm_claims_inap;
create policy rm_inap_select on public.rm_claims_inap
  for select to authenticated using (public.can_access_rm());

drop policy if exists rm_inap_insert on public.rm_claims_inap;
create policy rm_inap_insert on public.rm_claims_inap
  for insert to authenticated
  with check (public.can_write_rm() and not public.is_rm_period_locked('CBGS_REGULER', period_ym));

drop policy if exists rm_inap_update on public.rm_claims_inap;
create policy rm_inap_update on public.rm_claims_inap
  for update to authenticated
  using (public.can_write_rm() and not public.is_rm_period_locked('CBGS_REGULER', period_ym))
  with check (public.can_write_rm() and not public.is_rm_period_locked('CBGS_REGULER', period_ym));

drop policy if exists rm_inap_delete on public.rm_claims_inap;
create policy rm_inap_delete on public.rm_claims_inap
  for delete to authenticated
  using (public.can_delete_rm() and not public.is_rm_period_locked('CBGS_REGULER', period_ym));

-- Policies rm_claims_jalan
drop policy if exists rm_jalan_select on public.rm_claims_jalan;
create policy rm_jalan_select on public.rm_claims_jalan
  for select to authenticated using (public.can_access_rm());

drop policy if exists rm_jalan_insert on public.rm_claims_jalan;
create policy rm_jalan_insert on public.rm_claims_jalan
  for insert to authenticated
  with check (public.can_write_rm() and not public.is_rm_period_locked('CBGS_REGULER', period_ym));

drop policy if exists rm_jalan_update on public.rm_claims_jalan;
create policy rm_jalan_update on public.rm_claims_jalan
  for update to authenticated
  using (public.can_write_rm() and not public.is_rm_period_locked('CBGS_REGULER', period_ym))
  with check (public.can_write_rm() and not public.is_rm_period_locked('CBGS_REGULER', period_ym));

drop policy if exists rm_jalan_delete on public.rm_claims_jalan;
create policy rm_jalan_delete on public.rm_claims_jalan
  for delete to authenticated
  using (public.can_delete_rm() and not public.is_rm_period_locked('CBGS_REGULER', period_ym));

-- Policies rm_claims_pending
drop policy if exists rm_pending_select on public.rm_claims_pending;
create policy rm_pending_select on public.rm_claims_pending
  for select to authenticated using (public.can_access_rm());

drop policy if exists rm_pending_insert on public.rm_claims_pending;
create policy rm_pending_insert on public.rm_claims_pending
  for insert to authenticated
  with check (
    public.can_write_rm()
    and not public.is_rm_period_locked(case when tahap = 'Tahap_2' then 'PENDING_2' else 'PENDING_1' end, period_ym)
  );

drop policy if exists rm_pending_update on public.rm_claims_pending;
create policy rm_pending_update on public.rm_claims_pending
  for update to authenticated
  using (
    public.can_write_rm()
    and not public.is_rm_period_locked(case when tahap = 'Tahap_2' then 'PENDING_2' else 'PENDING_1' end, period_ym)
  )
  with check (
    public.can_write_rm()
    and not public.is_rm_period_locked(case when tahap = 'Tahap_2' then 'PENDING_2' else 'PENDING_1' end, period_ym)
  );

drop policy if exists rm_pending_delete on public.rm_claims_pending;
create policy rm_pending_delete on public.rm_claims_pending
  for delete to authenticated
  using (
    public.can_delete_rm()
    and not public.is_rm_period_locked(case when tahap = 'Tahap_2' then 'PENDING_2' else 'PENDING_1' end, period_ym)
  );

-- Policies rm_data_locks (hanya SUPER_ADMIN yang boleh tulis/ubah/hapus)
drop policy if exists rm_locks_select on public.rm_data_locks;
create policy rm_locks_select on public.rm_data_locks
  for select to authenticated using (public.can_access_rm());

drop policy if exists rm_locks_insert on public.rm_data_locks;
create policy rm_locks_insert on public.rm_data_locks
  for insert to authenticated with check (public.is_rm_super_admin());

drop policy if exists rm_locks_update on public.rm_data_locks;
create policy rm_locks_update on public.rm_data_locks
  for update to authenticated using (public.is_rm_super_admin()) with check (public.is_rm_super_admin());

drop policy if exists rm_locks_delete on public.rm_data_locks;
create policy rm_locks_delete on public.rm_data_locks
  for delete to authenticated using (public.is_rm_super_admin());

-- 7. Least-Privilege GRANTs
revoke all on public.rm_claims_inap, public.rm_claims_jalan, public.rm_claims_pending, public.rm_data_locks from anon;
grant select, insert, update, delete on public.rm_claims_inap, public.rm_claims_jalan, public.rm_claims_pending, public.rm_data_locks to authenticated;

grant execute on function public.can_access_rm() to authenticated;
grant execute on function public.can_write_rm() to authenticated;
grant execute on function public.can_delete_rm() to authenticated;
grant execute on function public.is_rm_super_admin() to authenticated;
grant execute on function public.is_rm_period_locked(text, text) to authenticated;
