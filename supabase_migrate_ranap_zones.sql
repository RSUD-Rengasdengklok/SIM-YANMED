-- ============================================================================
-- MIGRASI HAK AKSES KOORDINATOR PER ZONA RAWAT INAP (Z01 - Z05)
-- RSUD Rengasdengklok · SIM-YANMED & Penunjang Medis
-- Jalankan sekali di Supabase SQL Editor setelah supabase_seed_ranap.sql
-- ============================================================================

-- 1. Tambah kolom penugasan zona pada tabel profiles (NULL = semua zona RI / non-RI)
alter table public.profiles
  add column if not exists ranap_zone text;

do $$
begin
  if not exists (
    select 1 from pg_constraint
    where conname = 'profiles_ranap_zone_check'
  ) then
    alter table public.profiles
      add constraint profiles_ranap_zone_check
      check (ranap_zone is null or ranap_zone in ('Z01', 'Z02', 'Z03', 'Z04', 'Z05'));
  end if;
end $$;

create index if not exists idx_profiles_unit_ranap_zone
  on public.profiles(unit_code, ranap_zone);

-- 2. Perluas trigger proteksi kolom hak akses agar user biasa tidak bisa mengubah ranap_zone sendiri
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
       or new.ranap_zone is distinct from old.ranap_zone
       or new.username is distinct from old.username
       or new.status_aktif is distinct from old.status_aktif then
      raise exception 'Hanya Super Admin / Manajemen yang dapat mengubah username, role, unit, zona Rawat Inap, atau status aktif.';
    end if;
  end if;
  return new;
end;
$$;

-- 3. Helper functions hak akses per zona Rawat Inap
create or replace function public.current_user_ranap_zone()
returns text
language sql
stable
security definer
set search_path = public
as $$
  select ranap_zone from public.profiles where id = auth.uid() limit 1;
$$;

create or replace function public.can_write_ranap_zone(target_zone text)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select case
    when public.current_user_role() = 'SUPER_ADMIN' then true
    when public.current_user_unit() <> 'RI' then false
    when public.current_user_role() = 'KEPALA_UNIT' then true
    when public.current_user_role() = 'STAF_UNIT' then
      public.current_user_ranap_zone() is not null
      and public.current_user_ranap_zone() = target_zone
    else false
  end;
$$;

create or replace function public.can_write_ranap()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.current_user_role() = 'SUPER_ADMIN'
    or (
      public.current_user_unit() = 'RI'
      and (
        public.current_user_role() = 'KEPALA_UNIT'
        or (public.current_user_role() = 'STAF_UNIT' and public.current_user_ranap_zone() is not null)
      )
    );
$$;

create or replace function public.can_delete_ranap()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.current_user_role() = 'SUPER_ADMIN'
    or (public.current_user_unit() = 'RI' and public.current_user_role() = 'KEPALA_UNIT');
$$;

grant execute on function public.current_user_ranap_zone() to authenticated;
grant execute on function public.can_write_ranap_zone(text) to authenticated;
grant execute on function public.can_write_ranap() to authenticated;
grant execute on function public.can_delete_ranap() to authenticated;

-- 4. Perketat kebijakan RLS tulis per zona (baca tetap lintas 5 zona untuk can_access_ranap())
drop policy if exists "ranap_beds_write" on public.ranap_beds;
drop policy if exists "ranap_beds_insert" on public.ranap_beds;
drop policy if exists "ranap_beds_update" on public.ranap_beds;
create policy "ranap_beds_insert" on public.ranap_beds
  for insert to authenticated
  with check (public.can_write_ranap_zone(kode_zona));
create policy "ranap_beds_update" on public.ranap_beds
  for update to authenticated
  using (public.can_write_ranap_zone(kode_zona))
  with check (public.can_write_ranap_zone(kode_zona));

drop policy if exists "ranap_episodes_insert" on public.ranap_episodes;
drop policy if exists "ranap_episodes_update" on public.ranap_episodes;
drop policy if exists "ranap_episodes_delete" on public.ranap_episodes;
create policy "ranap_episodes_insert" on public.ranap_episodes
  for insert to authenticated
  with check (public.can_write_ranap_zone(kode_zona));
create policy "ranap_episodes_update" on public.ranap_episodes
  for update to authenticated
  using (public.can_write_ranap_zone(kode_zona))
  with check (public.can_write_ranap_zone(kode_zona));
create policy "ranap_episodes_delete" on public.ranap_episodes
  for delete to authenticated
  using (public.can_delete_ranap());

drop policy if exists "ranap_quality_write" on public.ranap_quality_logs;
drop policy if exists "ranap_quality_insert" on public.ranap_quality_logs;
drop policy if exists "ranap_quality_update" on public.ranap_quality_logs;
create policy "ranap_quality_insert" on public.ranap_quality_logs
  for insert to authenticated
  with check (public.can_write_ranap_zone(kode_zona));
create policy "ranap_quality_update" on public.ranap_quality_logs
  for update to authenticated
  using (public.can_write_ranap_zone(kode_zona))
  with check (public.can_write_ranap_zone(kode_zona));

drop policy if exists "ranap_census_write" on public.ranap_shift_census;
drop policy if exists "ranap_census_insert" on public.ranap_shift_census;
drop policy if exists "ranap_census_update" on public.ranap_shift_census;
create policy "ranap_census_insert" on public.ranap_shift_census
  for insert to authenticated
  with check (public.can_write_ranap_zone(kode_zona));
create policy "ranap_census_update" on public.ranap_shift_census
  for update to authenticated
  using (public.can_write_ranap_zone(kode_zona))
  with check (public.can_write_ranap_zone(kode_zona));

drop policy if exists "ranap_settings_write" on public.ranap_settings;
create policy "ranap_settings_write" on public.ranap_settings
  for all to authenticated
  using (public.is_management_or_admin() or public.can_delete_ranap())
  with check (public.is_management_or_admin() or public.can_delete_ranap());

-- 5. RPC atomik untuk mutasi kamar / pindah zona keluar ke bed READY zona lain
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

  -- Lepas bed asal ke status CLEANING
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

-- 6. Pastikan akun kepala unit RI lama ('ranap') tetap berakses semua zona (ranap_zone = NULL)
update public.profiles
  set ranap_zone = null
  where unit_code = 'RI' and role = 'KEPALA_UNIT';

-- 7. Pastikan role server-side (service_role) punya izin tabel untuk Edge Function admin-users
grant usage on schema public to service_role;
grant select, insert, update, delete on public.profiles to service_role;
grant select on public.role_permissions to service_role;
grant select, insert on public.audit_logs to service_role;
