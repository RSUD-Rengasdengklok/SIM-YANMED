-- ============================================================================
-- SIM-YANMED & PENUNJANG — RSUD RENGASDENGKLOK
-- Migrasi Brankas Privasi Identitas Pasien (Nama Pasien & NIK)
--
-- Tujuan:
-- 1. Seluruh tabel transaksi menyimpan Nama Pasien & NIK dalam format tersensor
--    (contoh: "Tn. Ah*** Su*****" dan "3215********0001"), sedangkan No. RM utuh.
-- 2. Nilai asli disimpan terpisah pada tabel `public.patient_pii_vault` yang
--    HANYA dapat dibaca/dihapus oleh peran SUPER_ADMIN melalui RLS ketat.
-- 3. Petugas unit tetap dapat menyimpan pasien baru melalui fungsi RPC
--    write-only `deposit_patient_pii_vault` tanpa hak baca (SELECT) ke brankas.
--
-- Jalankan skrip ini di Supabase Dashboard -> SQL Editor (idempoten).
-- ============================================================================

create table if not exists public.patient_pii_vault (
  vault_key text primary key,
  no_rm text,
  nama_pasien text,
  nama_ibu text,
  nama_bayi text,
  nik text,
  updated_at timestamptz not null default now()
);

create index if not exists idx_patient_pii_vault_no_rm on public.patient_pii_vault(no_rm);

alter table public.patient_pii_vault enable row level security;

-- Helper aman: verifikasi SUPER_ADMIN aktif
create or replace function public.is_active_super_admin()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.profiles
    where id = auth.uid()
      and role = 'SUPER_ADMIN'
      and status_aktif = true
  );
$$;

grant execute on function public.is_active_super_admin() to authenticated;

-- Hapus policy lama jika re-run agar idempoten
drop policy if exists "pii_vault_super_admin_select" on public.patient_pii_vault;
drop policy if exists "pii_vault_super_admin_write" on public.patient_pii_vault;
drop policy if exists "pii_vault_super_admin_delete" on public.patient_pii_vault;

-- Hak tabel minimal: authenticated hanya punya privilege dasar, semua disaring RLS ketat
revoke all on table public.patient_pii_vault from anon, public;
grant select, insert, update, delete on table public.patient_pii_vault to authenticated, service_role;

-- Hanya SUPER_ADMIN aktif yang boleh membaca, mengubah langsung, atau menghapus brankas PII
create policy "pii_vault_super_admin_select"
  on public.patient_pii_vault
  for select
  to authenticated
  using (public.is_active_super_admin());

create policy "pii_vault_super_admin_write"
  on public.patient_pii_vault
  for all
  to authenticated
  using (public.is_active_super_admin())
  with check (public.is_active_super_admin());

create policy "pii_vault_super_admin_delete"
  on public.patient_pii_vault
  for delete
  to authenticated
  using (public.is_active_super_admin());

-- Fungsi RPC write-only: mengizinkan petugas aktif menyimpan entri nama/NIK asli ke brankas
-- saat input/impor pasien, TANPA pernah mengembalikan atau membuka isi brankas.
create or replace function public.deposit_patient_pii_vault(p_entries jsonb)
returns integer
language plpgsql
security definer
set search_path = public
as $$
declare
  v_active boolean;
  v_count integer := 0;
  v_item jsonb;
  v_key text;
  v_no_rm text;
  v_nama_pasien text;
  v_nama_ibu text;
  v_nama_bayi text;
  v_nik text;
begin
  if auth.uid() is null then
    raise exception 'Autentikasi diperlukan.';
  end if;

  select exists (
    select 1 from public.profiles
    where id = auth.uid() and status_aktif = true
  ) into v_active;

  if not coalesce(v_active, false) then
    raise exception 'Akun petugas tidak aktif.';
  end if;

  if p_entries is null or jsonb_typeof(p_entries) <> 'array' then
    return 0;
  end if;

  for v_item in select * from jsonb_array_elements(p_entries)
  loop
    v_key := nullif(btrim(coalesce(v_item->>'vaultKey', '')), '');
    if v_key is null then
      continue;
    end if;

    v_no_rm := nullif(btrim(coalesce(v_item->>'noRm', '')), '');
    v_nama_pasien := nullif(btrim(coalesce(v_item->>'namaPasien', '')), '');
    v_nama_ibu := nullif(btrim(coalesce(v_item->>'namaIbu', '')), '');
    v_nama_bayi := nullif(btrim(coalesce(v_item->>'namaBayi', '')), '');
    v_nik := nullif(btrim(coalesce(v_item->>'nik', '')), '');

    -- Abaikan entri yang tidak memiliki nilai asli atau sudah tersensor
    if v_nama_pasien is null and v_nama_ibu is null and v_nama_bayi is null and v_nik is null then
      continue;
    end if;

    insert into public.patient_pii_vault (
      vault_key,
      no_rm,
      nama_pasien,
      nama_ibu,
      nama_bayi,
      nik,
      updated_at
    )
    values (
      v_key,
      v_no_rm,
      v_nama_pasien,
      v_nama_ibu,
      v_nama_bayi,
      v_nik,
      now()
    )
    on conflict (vault_key) do update set
      no_rm = coalesce(excluded.no_rm, public.patient_pii_vault.no_rm),
      nama_pasien = coalesce(excluded.nama_pasien, public.patient_pii_vault.nama_pasien),
      nama_ibu = coalesce(excluded.nama_ibu, public.patient_pii_vault.nama_ibu),
      nama_bayi = coalesce(excluded.nama_bayi, public.patient_pii_vault.nama_bayi),
      nik = coalesce(excluded.nik, public.patient_pii_vault.nik),
      updated_at = now();

    v_count := v_count + 1;
  end loop;

  return v_count;
end;
$$;

revoke all on function public.deposit_patient_pii_vault(jsonb) from anon, public;
grant execute on function public.deposit_patient_pii_vault(jsonb) to authenticated;
