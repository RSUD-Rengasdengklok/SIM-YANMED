-- ============================================================================
-- MIGRASI PEMBARUAN RAWAT INAP: BAYI RAWAT GABUNG (NON-BOR), KOLOM MUTU & MASTER
-- RSUD Rengasdengklok · SIM-YANMED & Penunjang Medis
-- Jalankan sekali di Supabase SQL Editor (idempoten / aman dijalankan ulang)
-- Prasyarat: supabase_seed_ranap.sql & supabase_migrate_ranap_zones.sql sudah dijalankan
-- ============================================================================

-- 1. Pastikan kolom klinis & keselamatan pasien tersedia di public.ranap_episodes
alter table public.ranap_episodes
  add column if not exists asal_faskes text default 'Datang Sendiri',
  add column if not exists jenis_kunjungan text default 'Baru',
  add column if not exists alasan_rujuk text default '',
  add column if not exists alasan_aps text default '',
  add column if not exists jenis_insiden text default 'Tidak Cedera',
  add column if not exists sasaran_keselamatan text default 'SKP 1 · Ketepatan Identifikasi Pasien',
  add column if not exists status_pasien text default 'Non Infeksius',
  add column if not exists surveilance_ppi text default 'Tidak Ada';

-- 2. Tambah kolom referensi kustom di public.ranap_settings (Jaminan, Asal Masuk, Cara Keluar)
alter table public.ranap_settings
  add column if not exists custom_references jsonb;

-- 3. Izinkan Kepala Unit RI / Manajemen / Super Admin mengelola Master Bed (INSERT, UPDATE, DELETE)
drop policy if exists "ranap_beds_delete" on public.ranap_beds;
create policy "ranap_beds_delete" on public.ranap_beds
  for delete to authenticated
  using (public.is_management_or_admin() or public.can_delete_ranap());

drop policy if exists "ranap_beds_insert" on public.ranap_beds;
create policy "ranap_beds_insert" on public.ranap_beds
  for insert to authenticated
  with check (
    public.is_management_or_admin()
    or public.can_delete_ranap()
    or public.can_write_ranap_zone(kode_zona)
  );

drop policy if exists "ranap_beds_update" on public.ranap_beds;
create policy "ranap_beds_update" on public.ranap_beds
  for update to authenticated
  using (
    public.is_management_or_admin()
    or public.can_delete_ranap()
    or public.can_write_ranap_zone(kode_zona)
  )
  with check (
    public.is_management_or_admin()
    or public.can_delete_ranap()
    or public.can_write_ranap_zone(kode_zona)
  );

-- 4. Buat tabel Bayi Rawat Gabung (Non-BOR Kemenkes — terpisah dari ranap_episodes)
create table if not exists public.ranap_bayi_rawat_gabung (
  id text primary key,
  episode_ibu_id text not null references public.ranap_episodes(id) on delete cascade,
  no_rm_ibu text not null default '',
  nama_ibu text not null default '',
  kode_zona text not null check (kode_zona in ('Z01', 'Z02', 'Z03', 'Z04', 'Z05')),
  nama_zona text not null default '',
  no_kamar text not null default '',
  no_bed text not null default '',
  no_rm_bayi text not null default '',
  nama_bayi text not null,
  jenis_kelamin text not null default 'Laki-laki' check (jenis_kelamin in ('Laki-laki', 'Perempuan')),
  tgl_lahir date not null,
  jam_lahir text not null default '',
  berat_lahir_gram integer,
  cara_lahir text not null default 'Normal / Spontan',
  dpjp_anak text not null default '',
  status_bayi text not null default 'RAWAT_GABUNG'
    check (status_bayi in ('RAWAT_GABUNG', 'PULANG_BERSAMA_IBU', 'PINDAH_PERINA', 'PINDAH_NICU', 'DIRUJUK', 'MENINGGAL')),
  tgl_keluar date,
  jam_keluar text not null default '',
  alasan_status text not null default '',
  catatan_klinis text not null default '',
  petugas_input text not null default '',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists idx_ranap_bayi_episode_ibu on public.ranap_bayi_rawat_gabung(episode_ibu_id);
create index if not exists idx_ranap_bayi_zona on public.ranap_bayi_rawat_gabung(kode_zona);
create index if not exists idx_ranap_bayi_status on public.ranap_bayi_rawat_gabung(status_bayi);
create index if not exists idx_ranap_bayi_tgl_lahir on public.ranap_bayi_rawat_gabung(tgl_lahir desc);

alter table public.ranap_bayi_rawat_gabung enable row level security;

drop policy if exists "ranap_bayi_select" on public.ranap_bayi_rawat_gabung;
create policy "ranap_bayi_select" on public.ranap_bayi_rawat_gabung
  for select to authenticated
  using (public.can_access_ranap());

drop policy if exists "ranap_bayi_insert" on public.ranap_bayi_rawat_gabung;
create policy "ranap_bayi_insert" on public.ranap_bayi_rawat_gabung
  for insert to authenticated
  with check (public.can_write_ranap_zone(kode_zona));

drop policy if exists "ranap_bayi_update" on public.ranap_bayi_rawat_gabung;
create policy "ranap_bayi_update" on public.ranap_bayi_rawat_gabung
  for update to authenticated
  using (public.can_write_ranap_zone(kode_zona))
  with check (public.can_write_ranap_zone(kode_zona));

drop policy if exists "ranap_bayi_delete" on public.ranap_bayi_rawat_gabung;
create policy "ranap_bayi_delete" on public.ranap_bayi_rawat_gabung
  for delete to authenticated
  using (public.can_delete_ranap());

grant select, insert, update, delete on public.ranap_bayi_rawat_gabung to authenticated;

-- 5. Perbarui RPC atomik transfer_ranap_episode agar Bayi Rawat Gabung ikut pindah otomatis bersama Ibu
create or replace function public.transfer_ranap_episode(
  p_episode_id text,
  p_target_bed_id text,
  p_tgl_mutasi date default null,
  p_jam_mutasi text default null,
  p_sif_masuk text default 'SIF 1',
  p_catatan_klinis text default ''
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_actor public.profiles%rowtype;
  v_ep public.ranap_episodes%rowtype;
  v_target public.ranap_beds%rowtype;
  v_tgl date;
  v_jam text;
  v_now timestamptz := now();
  v_same_zone boolean;
  v_los integer;
  v_new_id text;
  v_quarter text;
begin
  if auth.uid() is null then
    raise exception 'Autentikasi diperlukan.';
  end if;

  select * into v_actor from public.profiles where id = auth.uid() limit 1;
  if v_actor.id is null or not v_actor.status_aktif then
    raise exception 'Profil pengguna tidak aktif atau tidak ditemukan.';
  end if;

  select * into v_ep from public.ranap_episodes where id = p_episode_id for update;
  if v_ep.id is null then
    raise exception 'Episode pasien tidak ditemukan.';
  end if;
  if v_ep.status_rawat <> 'DIRAWAT' then
    raise exception 'Hanya pasien berstatus DIRAWAT yang dapat dimutasi.';
  end if;

  if not public.can_write_ranap_zone(v_ep.kode_zona) then
    raise exception 'Akses ditolak: Anda hanya dapat memutasi pasien dari zona milik Anda.';
  end if;

  select * into v_target from public.ranap_beds where id = p_target_bed_id for update;
  if v_target.id is null then
    raise exception 'Tempat tidur tujuan tidak ditemukan.';
  end if;
  if v_target.status_bed <> 'READY' then
    raise exception 'Tempat tidur tujuan tidak berstatus READY.';
  end if;

  v_tgl := coalesce(p_tgl_mutasi, (timezone('Asia/Jakarta', v_now))::date);
  v_jam := left(coalesce(nullif(trim(p_jam_mutasi), ''), to_char(timezone('Asia/Jakarta', v_now), 'HH24:MI')), 5);
  v_same_zone := (v_ep.kode_zona = v_target.kode_zona);

  update public.ranap_beds
    set status_bed = 'CLEANING',
        active_episode_id = null,
        catatan_bed = 'Pembersihan pasca mutasi pasien',
        updated_at = v_now
    where id = v_ep.bed_id;

  if v_same_zone then
    update public.ranap_episodes
      set bed_id = v_target.id,
          no_kamar = v_target.no_kamar,
          no_bed = v_target.no_bed,
          kelas_perawatan = v_target.kelas,
          catatan_klinis = case when coalesce(trim(p_catatan_klinis), '') <> '' then trim(p_catatan_klinis) else catatan_klinis end,
          updated_at = v_now
      where id = v_ep.id;

    update public.ranap_beds
      set status_bed = 'OCCUPIED',
          active_episode_id = v_ep.id,
          catatan_bed = '',
          updated_at = v_now
      where id = v_target.id;

    update public.ranap_bayi_rawat_gabung
      set no_kamar = v_target.no_kamar,
          no_bed = v_target.no_bed,
          updated_at = v_now
      where episode_ibu_id = v_ep.id
        and status_bayi = 'RAWAT_GABUNG';

    v_new_id := v_ep.id;
  else
    v_los := greatest(1, (v_tgl - v_ep.tgl_masuk));
    update public.ranap_episodes
      set status_rawat = 'PINDAH_ZONA',
          tgl_keluar = v_tgl,
          jam_keluar = v_jam,
          cara_keluar = 'Pindah Zona / Ruang Intensif',
          lama_dirawat_los = v_los,
          rencana_pulang = false,
          updated_at = v_now
      where id = v_ep.id;

    v_new_id := 'RNP-' || to_char(v_tgl, 'YYYY') || '-' || upper(substring(md5(random()::text || clock_timestamp()::text) from 1 for 6));
    v_quarter := 'Q' || extract(quarter from v_tgl)::int::text;

    insert into public.ranap_episodes (
      id, timestamp_input, periode_bulan, periode_triwulan, tahun, sif_masuk, petugas_input,
      kode_zona, nama_zona, no_kamar, no_bed, kelas_perawatan, bed_id, status_rawat,
      no_rm, nama_pasien, nik, jenis_kelamin, tanggal_lahir, usia_thn, kategori_usia,
      jenis_jaminan, asal_masuk, asal_faskes, jenis_kunjungan, status_pasien,
      tgl_masuk, jam_bed_ready, jam_masuk, durasi_transfer_menit,
      dpjp, spesialisasi, kode_icd10, diagnosis_masuk, diagnosis_keluar,
      kasus_tb, identifikasi_pasien, skor_risiko_jatuh,
      asesmen_kep_selesai, asesmen_medis_selesai, status_asesmen_24j,
      upaya_cegah_jatuh, kejadian_jatuh_cacat, kejadian_hais, kejadian_ido,
      jenis_insiden, sasaran_keselamatan, surveilance_ppi, rencana_pulang,
      catatan_klinis, updated_at
    ) values (
      v_new_id, v_now, to_char(v_tgl, 'YYYY-MM'), v_quarter, extract(year from v_tgl)::int,
      coalesce(nullif(trim(p_sif_masuk), ''), 'SIF 1'), v_actor.nama_lengkap,
      v_target.kode_zona, v_target.nama_zona, v_target.no_kamar, v_target.no_bed, v_target.kelas, v_target.id, 'DIRAWAT',
      v_ep.no_rm, v_ep.nama_pasien, v_ep.nik, v_ep.jenis_kelamin, v_ep.tanggal_lahir, v_ep.usia_thn, v_ep.kategori_usia,
      v_ep.jenis_jaminan, 'Pindah Zona', v_ep.asal_faskes, v_ep.jenis_kunjungan, v_ep.status_pasien,
      v_tgl, '', v_jam, null,
      v_ep.dpjp, v_ep.spesialisasi, v_ep.kode_icd10, v_ep.diagnosis_masuk, '',
      v_ep.kasus_tb, v_ep.identifikasi_pasien, v_ep.skor_risiko_jatuh,
      v_ep.asesmen_kep_selesai, v_ep.asesmen_medis_selesai, v_ep.status_asesmen_24j,
      v_ep.upaya_cegah_jatuh, 'Tidak', 'Tidak', 'Tidak',
      'Tidak Cedera', v_ep.sasaran_keselamatan, 'Tidak Ada', false,
      coalesce(nullif(trim(p_catatan_klinis), ''), 'Mutasi dari ' || v_ep.nama_zona), v_now
    );

    update public.ranap_beds
      set status_bed = 'OCCUPIED',
          active_episode_id = v_new_id,
          catatan_bed = '',
          updated_at = v_now
      where id = v_target.id;

    update public.ranap_bayi_rawat_gabung
      set episode_ibu_id = v_new_id,
          kode_zona = v_target.kode_zona,
          nama_zona = v_target.nama_zona,
          no_kamar = v_target.no_kamar,
          no_bed = v_target.no_bed,
          updated_at = v_now
      where episode_ibu_id = v_ep.id
        and status_bayi = 'RAWAT_GABUNG';
  end if;

  insert into public.audit_logs (
    action, entity, entity_id, unit_code, actor_id, actor_username, actor_name, actor_role, summary
  ) values (
    'UPDATE', 'ranap_episodes', v_ep.id, 'RI', v_actor.id, v_actor.username, v_actor.nama_lengkap, v_actor.role,
    case when v_same_zone then 'Mutasi kamar ' else 'Pindah zona ' end ||
    v_ep.nama_pasien || ' dari ' || v_ep.nama_zona || ' ke ' || v_target.nama_zona || ' ' || v_target.no_kamar || ' ' || v_target.no_bed
  );

  return jsonb_build_object(
    'sameZone', v_same_zone,
    'oldEpisodeId', v_ep.id,
    'newEpisodeId', v_new_id,
    'targetZone', v_target.kode_zona,
    'targetZoneName', v_target.nama_zona
  );
end;
$$;

grant execute on function public.transfer_ranap_episode(text, text, date, text, text, text) to authenticated;
