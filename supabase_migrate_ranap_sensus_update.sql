-- ============================================================================
-- MIGRASI SENSUS HARIAN RAWAT INAP (SHRI) & TV EXTRAS ZERO-PII
-- RSUD Rengasdengklok · SIM-YANMED & Penunjang Medis
-- Jalankan sekali di Supabase SQL Editor (idempoten / aman dijalankan ulang)
-- Prasyarat: supabase_seed_ranap.sql, supabase_migrate_ranap_zones.sql,
--            dan supabase_migrate_ranap_update.sql sudah dijalankan
-- ============================================================================

-- 1. Tabel Sensus Harian Rawat Inap per Shift (SIF 1 / SIF 2 / SIF 3)
create table if not exists public.ranap_sensus_shift (
  id text primary key,
  tanggal date not null,
  periode_bulan text not null,
  periode_triwulan text not null,
  tahun integer not null,
  kode_zona text not null check (kode_zona in ('Z01', 'Z02', 'Z03', 'Z04', 'Z05')),
  nama_zona text not null default '',
  sif text not null check (sif in ('SIF 1', 'SIF 2', 'SIF 3')),
  petugas_pj text not null default '',
  pasien_awal integer not null default 0 check (pasien_awal >= 0),
  pasien_masuk integer not null default 0 check (pasien_masuk >= 0),
  pindah_masuk integer not null default 0 check (pindah_masuk >= 0),
  pulang_hidup integer not null default 0 check (pulang_hidup >= 0),
  pulang_aps integer not null default 0 check (pulang_aps >= 0),
  dirujuk integer not null default 0 check (dirujuk >= 0),
  meninggal_kurang_48 integer not null default 0 check (meninggal_kurang_48 >= 0),
  meninggal_lebih_48 integer not null default 0 check (meninggal_lebih_48 >= 0),
  pindah_keluar integer not null default 0 check (pindah_keluar >= 0),
  pasien_sisa_akhir integer not null default 0 check (pasien_sisa_akhir >= 0),
  status_konfirmasi text not null default 'Terkonfirmasi - Ada Pasien/Mutasi',
  catatan_operan text not null default '',
  timestamp_konfirmasi timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint uq_ranap_sensus_tanggal_zona_sif unique (tanggal, kode_zona, sif)
);

create index if not exists idx_ranap_sensus_periode on public.ranap_sensus_shift(periode_bulan, kode_zona);
create index if not exists idx_ranap_sensus_tanggal on public.ranap_sensus_shift(tanggal desc);

alter table public.ranap_sensus_shift enable row level security;

drop policy if exists "ranap_sensus_select" on public.ranap_sensus_shift;
create policy "ranap_sensus_select" on public.ranap_sensus_shift
  for select to authenticated
  using (public.can_access_ranap());

drop policy if exists "ranap_sensus_insert" on public.ranap_sensus_shift;
create policy "ranap_sensus_insert" on public.ranap_sensus_shift
  for insert to authenticated
  with check (public.can_write_ranap_zone(kode_zona));

drop policy if exists "ranap_sensus_update" on public.ranap_sensus_shift;
create policy "ranap_sensus_update" on public.ranap_sensus_shift
  for update to authenticated
  using (public.can_write_ranap_zone(kode_zona))
  with check (public.can_write_ranap_zone(kode_zona));

drop policy if exists "ranap_sensus_delete" on public.ranap_sensus_shift;
create policy "ranap_sensus_delete" on public.ranap_sensus_shift
  for delete to authenticated
  using (public.can_delete_ranap());

grant select, insert, update, delete on public.ranap_sensus_shift to authenticated;

-- 2. RPC Publik Zero-PII untuk Rencana Pulang & Bayi Rawat Gabung (Non-BOR) pada Layar TV
create or replace function public.get_public_ranap_tv_extras()
returns table (
  kode_zona text,
  rencana_pulang integer,
  bayi_rawat_gabung integer
)
language sql
security definer
set search_path = public
as $$
  with zones(kode_zona) as (
    values ('Z01'), ('Z02'), ('Z03'), ('Z04'), ('Z05')
  ),
  rp as (
    select kode_zona, count(*)::integer as cnt
    from public.ranap_episodes
    where status_rawat = 'DIRAWAT' and coalesce(rencana_pulang, false) = true
    group by kode_zona
  ),
  bayi as (
    select kode_zona, count(*)::integer as cnt
    from public.ranap_bayi_rawat_gabung
    where status_bayi = 'RAWAT_GABUNG'
    group by kode_zona
  )
  select
    z.kode_zona,
    coalesce(rp.cnt, 0) as rencana_pulang,
    coalesce(bayi.cnt, 0) as bayi_rawat_gabung
  from zones z
  left join rp on rp.kode_zona = z.kode_zona
  left join bayi on bayi.kode_zona = z.kode_zona
  order by z.kode_zona;
$$;

grant execute on function public.get_public_ranap_tv_extras() to anon, authenticated;
