-- ============================================================================
-- SIM-YANMED RSUD RENGASDENGKLOK — MODUL LENGKAP BANK DARAH (BDRS)
-- Jalankan SEKALI di Supabase SQL Editor (aman dijalankan ulang / idempoten)
-- Tidak menyimpan password polos; akun login tetap melalui Supabase Auth.
-- ============================================================================

-- 1. Tabel Master Komponen Darah (WB, PRC, TC, FFP)
create table if not exists public.bdrs_components (
  id text primary key,
  kode text unique not null,
  nama text not null,
  suhu_simpan text not null,
  masa_simpan_hari integer not null check (masa_simpan_hari > 0),
  volume_default_ml integer not null check (volume_default_ml > 0),
  keterangan text not null default '',
  harga_pengeluaran_pmi integer not null default 490000 check (harga_pengeluaran_pmi >= 0),
  tarif_pendapatan_rs integer not null default 0 check (tarif_pendapatan_rs >= 0),
  status_aktif boolean not null default true,
  updated_at timestamptz not null default now()
);

-- 2. Tabel Master Jejaring UTD PMI
create table if not exists public.bdrs_utd_sources (
  id text primary key,
  kode text unique not null,
  nama text not null,
  kota text not null default '',
  alamat text not null default '',
  telepon text not null default '',
  pic text not null default '',
  status_aktif boolean not null default true,
  updated_at timestamptz not null default now()
);

-- 3. Tabel Pengaturan BDRS (Stok Minimum & Harga Default)
create table if not exists public.bdrs_settings (
  key text primary key,
  value text not null,
  keterangan text not null default '',
  updated_at timestamptz not null default now()
);

-- 4. Tabel Restok Darah Masuk dari UTD PMI
create table if not exists public.bdrs_restocks (
  id text primary key,
  tgl_restok date not null,
  nama_utd text not null,
  no_berita_acara text not null default '-',
  gol_darah text not null check (gol_darah in ('A', 'B', 'AB', 'O')),
  rhesus text not null check (rhesus in ('Positif (+)', 'Negatif (-)')),
  komponen text not null,
  jumlah_kantong integer not null check (jumlah_kantong > 0),
  daftar_no_kantong text not null default '',
  tgl_sadap date not null,
  tgl_kadaluarsa date not null,
  volume_ml integer not null default 250 check (volume_ml > 0),
  petugas_penerima text not null default '',
  keterangan text not null default '',
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now()
);

-- 5. Tabel Stok Kantong Darah Individual (FEFO)
create table if not exists public.bdrs_blood_bags (
  id text primary key,
  no_kantong text unique not null,
  gol_darah text not null check (gol_darah in ('A', 'B', 'AB', 'O')),
  rhesus text not null check (rhesus in ('Positif (+)', 'Negatif (-)')),
  komponen text not null,
  volume_ml integer not null default 250 check (volume_ml > 0),
  tgl_sadap date not null,
  tgl_kadaluarsa date not null,
  asal_utd text not null,
  status_kantong text not null default 'Tersedia' check (status_kantong in ('Tersedia', 'Terpakai', 'Kadaluarsa', 'Dibatalkan')),
  restock_id text references public.bdrs_restocks(id) on delete set null,
  request_id text,
  updated_at timestamptz not null default now()
);
create index if not exists idx_bdrs_bags_fefo
  on public.bdrs_blood_bags (status_kantong, gol_darah, rhesus, komponen, tgl_kadaluarsa);

-- 6. Tabel Permintaan Darah & Pemeriksaan Crossmatch BDRS
create table if not exists public.bdrs_requests (
  id text primary key,
  tgl_permintaan date not null,
  no_rm text not null default '',
  nama_pasien text not null,
  jenis_kelamin text not null default 'Perempuan' check (jenis_kelamin in ('Laki-laki', 'Perempuan')),
  gol_darah text not null check (gol_darah in ('A', 'B', 'AB', 'O')),
  rhesus text not null check (rhesus in ('Positif (+)', 'Negatif (-)')),
  komponen text not null,
  jumlah_kantong integer not null default 1 check (jumlah_kantong > 0),
  ruangan text not null default '',
  dokter_pengirim text not null default '',
  diagnosa text not null default '',
  indikasi_transfusi text not null default '',
  hb_pasien text not null default '',
  petugas_pemeriksa text not null default '',
  hasil_crossmatch text not null default 'Menunggu Pemeriksaan',
  kantong_diberikan text not null default '',
  status text not null default 'Menunggu' check (status in ('Menunggu', 'Pemeriksaan Crossmatch', 'Siap Diambil', 'Terpenuhi', 'Dibatalkan')),
  tgl_selesai timestamptz,
  created_by uuid references auth.users(id),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
create index if not exists idx_bdrs_requests_date on public.bdrs_requests (tgl_permintaan desc);
create index if not exists idx_bdrs_requests_status on public.bdrs_requests (status);

-- ============================================================================
-- AKTIVASI RLS & KEBIJAKAN KEAMANAN
-- ============================================================================
alter table public.bdrs_components enable row level security;
alter table public.bdrs_utd_sources enable row level security;
alter table public.bdrs_settings enable row level security;
alter table public.bdrs_restocks enable row level security;
alter table public.bdrs_blood_bags enable row level security;
alter table public.bdrs_requests enable row level security;

grant select, insert, update, delete on public.bdrs_components to authenticated;
grant select, insert, update, delete on public.bdrs_utd_sources to authenticated;
grant select, insert, update on public.bdrs_settings to authenticated;
grant select, insert, update, delete on public.bdrs_restocks to authenticated;
grant select, insert, update, delete on public.bdrs_blood_bags to authenticated;
grant select, insert, update, delete on public.bdrs_requests to authenticated;

-- Komponen, UTD, Pengaturan: terbaca semua user login; diubah Admin/Manajemen/Kepala Unit BDR
drop policy if exists "bdrs_components_read" on public.bdrs_components;
create policy "bdrs_components_read" on public.bdrs_components for select to authenticated using (true);
drop policy if exists "bdrs_components_write" on public.bdrs_components;
create policy "bdrs_components_write" on public.bdrs_components for all to authenticated
  using (public.is_management_or_admin() or (public.current_user_unit() = 'BDR' and public.current_user_role() = 'KEPALA_UNIT'))
  with check (public.is_management_or_admin() or (public.current_user_unit() = 'BDR' and public.current_user_role() = 'KEPALA_UNIT'));

drop policy if exists "bdrs_utd_read" on public.bdrs_utd_sources;
create policy "bdrs_utd_read" on public.bdrs_utd_sources for select to authenticated using (true);
drop policy if exists "bdrs_utd_write" on public.bdrs_utd_sources;
create policy "bdrs_utd_write" on public.bdrs_utd_sources for all to authenticated
  using (public.is_management_or_admin() or (public.current_user_unit() = 'BDR' and public.current_user_role() = 'KEPALA_UNIT'))
  with check (public.is_management_or_admin() or (public.current_user_unit() = 'BDR' and public.current_user_role() = 'KEPALA_UNIT'));

drop policy if exists "bdrs_settings_read" on public.bdrs_settings;
create policy "bdrs_settings_read" on public.bdrs_settings for select to authenticated using (true);
drop policy if exists "bdrs_settings_write" on public.bdrs_settings;
create policy "bdrs_settings_write" on public.bdrs_settings for all to authenticated
  using (public.is_management_or_admin() or (public.current_user_unit() = 'BDR' and public.current_user_role() = 'KEPALA_UNIT'))
  with check (public.is_management_or_admin() or (public.current_user_unit() = 'BDR' and public.current_user_role() = 'KEPALA_UNIT'));

-- Restok, Stok Kantong, Permintaan: baca untuk manajemen/admin/BDR; tulis untuk staf/kepala BDR/admin/manajemen
drop policy if exists "bdrs_restocks_select" on public.bdrs_restocks;
create policy "bdrs_restocks_select" on public.bdrs_restocks for select to authenticated
  using (public.is_management_or_admin() or public.current_user_unit() = 'BDR');
drop policy if exists "bdrs_restocks_write" on public.bdrs_restocks;
create policy "bdrs_restocks_write" on public.bdrs_restocks for insert to authenticated
  with check (public.is_management_or_admin() or public.current_user_unit() = 'BDR');
drop policy if exists "bdrs_restocks_update" on public.bdrs_restocks;
create policy "bdrs_restocks_update" on public.bdrs_restocks for update to authenticated
  using (public.is_management_or_admin() or public.current_user_unit() = 'BDR')
  with check (public.is_management_or_admin() or public.current_user_unit() = 'BDR');
drop policy if exists "bdrs_restocks_delete" on public.bdrs_restocks;
create policy "bdrs_restocks_delete" on public.bdrs_restocks for delete to authenticated
  using (public.is_management_or_admin() or (public.current_user_unit() = 'BDR' and public.current_user_role() = 'KEPALA_UNIT'));

drop policy if exists "bdrs_bags_select" on public.bdrs_blood_bags;
create policy "bdrs_bags_select" on public.bdrs_blood_bags for select to authenticated
  using (public.is_management_or_admin() or public.current_user_unit() = 'BDR');
drop policy if exists "bdrs_bags_insert" on public.bdrs_blood_bags;
create policy "bdrs_bags_insert" on public.bdrs_blood_bags for insert to authenticated
  with check (public.is_management_or_admin() or public.current_user_unit() = 'BDR');
drop policy if exists "bdrs_bags_update" on public.bdrs_blood_bags;
create policy "bdrs_bags_update" on public.bdrs_blood_bags for update to authenticated
  using (public.is_management_or_admin() or public.current_user_unit() = 'BDR')
  with check (public.is_management_or_admin() or public.current_user_unit() = 'BDR');
drop policy if exists "bdrs_bags_delete" on public.bdrs_blood_bags;
create policy "bdrs_bags_delete" on public.bdrs_blood_bags for delete to authenticated
  using (public.is_management_or_admin() or (public.current_user_unit() = 'BDR' and public.current_user_role() = 'KEPALA_UNIT'));

drop policy if exists "bdrs_requests_select" on public.bdrs_requests;
create policy "bdrs_requests_select" on public.bdrs_requests for select to authenticated
  using (public.is_management_or_admin() or public.current_user_unit() = 'BDR');
drop policy if exists "bdrs_requests_insert" on public.bdrs_requests;
create policy "bdrs_requests_insert" on public.bdrs_requests for insert to authenticated
  with check (public.is_management_or_admin() or public.current_user_unit() = 'BDR');
drop policy if exists "bdrs_requests_update" on public.bdrs_requests;
create policy "bdrs_requests_update" on public.bdrs_requests for update to authenticated
  using (public.is_management_or_admin() or public.current_user_unit() = 'BDR')
  with check (public.is_management_or_admin() or public.current_user_unit() = 'BDR');
drop policy if exists "bdrs_requests_delete" on public.bdrs_requests;
create policy "bdrs_requests_delete" on public.bdrs_requests for delete to authenticated
  using (public.is_management_or_admin() or (public.current_user_unit() = 'BDR' and public.current_user_role() = 'KEPALA_UNIT'));

-- ============================================================================
-- DATA AWAL (SEED) MASTER BDRS
-- ============================================================================
insert into public.bdrs_components (id, kode, nama, suhu_simpan, masa_simpan_hari, volume_default_ml, keterangan, harga_pengeluaran_pmi, tarif_pendapatan_rs, status_aktif) values
  ('KMP-001', 'WB', 'Whole Blood (Darah Lengkap)', '2°C s/d 6°C', 35, 350, 'Mengandung sel darah merah, leukosit, trombosit, dan plasma', 490000, 0, true),
  ('KMP-002', 'PRC', 'Packed Red Cells (Sel Darah Merah Pekat)', '2°C s/d 6°C', 35, 250, 'Pilihan utama terapi anemia dan perdarahan akut', 490000, 0, true),
  ('KMP-003', 'TC', 'Thrombocyte Concentrate (Konsentrat Trombosit)', '20°C s/d 24°C (Agitator)', 5, 60, 'Indikasi trombositopenia berat atau DBD', 490000, 0, true),
  ('KMP-004', 'FFP', 'Fresh Frozen Plasma (Plasma Segar Beku)', '-25°C s/d -30°C', 365, 200, 'Gangguan faktor pembekuan darah / koagulopati', 490000, 0, true)
on conflict (id) do nothing;

insert into public.bdrs_utd_sources (id, kode, nama, kota, alamat, telepon, pic, status_aktif) values
  ('UTD-001', 'UTD-KRW', 'UTD PMI Kabupaten Karawang', 'Karawang', 'Jl. Jend. Ahmad Yani No. 68, Karawang Barat', '(0267) 402190', 'Koordinator Distribusi PMI Karawang', true),
  ('UTD-002', 'UTD-BKS', 'UTD PMI Kabupaten Bekasi', 'Bekasi', 'Jl. Teuku Umar No. 49, Cibitung, Bekasi', '(021) 88331224', 'Bagian Pelayanan Darah PMI Bekasi', true),
  ('UTD-003', 'UTD-PWK', 'UTD PMI Kabupaten Purwakarta', 'Purwakarta', 'Jl. Ibrahim Singadilaga No. 55, Purwakarta', '(0264) 200118', 'Koordinator Logistik Darah', true)
on conflict (id) do nothing;

insert into public.bdrs_settings (key, value, keterangan) values
  ('MIN_STOK_A', '8', 'Batas Minimum Stok Golongan Darah A (Kantong)'),
  ('MIN_STOK_B', '8', 'Batas Minimum Stok Golongan Darah B (Kantong)'),
  ('MIN_STOK_AB', '5', 'Batas Minimum Stok Golongan Darah AB (Kantong)'),
  ('MIN_STOK_O', '12', 'Batas Minimum Stok Golongan Darah O (Kantong)'),
  ('HARGA_KANTONG_DEFAULT', '490000', 'Harga Satuan Default Pengeluaran Kantong Darah UTD PMI (Rp)'),
  ('TARIF_PENDAPATAN_DEFAULT', '0', 'Tarif Satuan Default Pendapatan Pelayanan BDRS RS (Rp)')
on conflict (key) do nothing;

-- Sinkronkan 8 analis/petugas BDRS asli ke master_data (tanpa menghapus unit lain)
delete from public.master_data where kategori = 'STAFF' and unit_code = 'BDR';
insert into public.master_data (id, kategori, unit_code, kode, nama, atribut, status_aktif) values
  ('STF-BDR-001', 'STAFF', 'BDR', 'BDR-001', 'Budi Purnomo', '{"nipStr":"","jabatan":"Koordinator Teknis BDRS","kontak":"","jadwal":"Shift Pagi / Supervisi"}'::jsonb, true),
  ('STF-BDR-002', 'STAFF', 'BDR', 'BDR-002', 'Luthfiyah Rohadatul Aisy, Amd.AK', '{"nipStr":"","jabatan":"Analis Pelaksana BDRS","kontak":"","jadwal":"Rotasi SIF 1-3"}'::jsonb, true),
  ('STF-BDR-003', 'STAFF', 'BDR', 'BDR-003', 'Detia Eka Putri, A.Md.Kes', '{"nipStr":"","jabatan":"Analis Pelaksana BDRS","kontak":"","jadwal":"Rotasi SIF 1-3"}'::jsonb, true),
  ('STF-BDR-004', 'STAFF', 'BDR', 'BDR-004', 'Sultan Rahmat Kurniawan, A.Md.Kes', '{"nipStr":"","jabatan":"Analis Pelaksana BDRS","kontak":"","jadwal":"Rotasi SIF 1-3"}'::jsonb, true),
  ('STF-BDR-005', 'STAFF', 'BDR', 'BDR-005', 'Millenia Ramadhani, A.Md.Kes', '{"nipStr":"","jabatan":"Analis Pelaksana BDRS","kontak":"","jadwal":"Rotasi SIF 1-3"}'::jsonb, true),
  ('STF-BDR-006', 'STAFF', 'BDR', 'BDR-006', 'Dinda Hani Yulianti, A.Md.AK', '{"nipStr":"","jabatan":"Analis Pelaksana BDRS","kontak":"","jadwal":"Rotasi SIF 1-3"}'::jsonb, true),
  ('STF-BDR-007', 'STAFF', 'BDR', 'BDR-007', 'Galuh Ramadhan Hadiwangsa, A.Md.AK', '{"nipStr":"","jabatan":"Analis Pelaksana BDRS","kontak":"","jadwal":"Rotasi SIF 1-3"}'::jsonb, true),
  ('STF-BDR-008', 'STAFF', 'BDR', 'BDR-008', 'Novalino Fahreza Zen, A.Md.Kes', '{"nipStr":"","jabatan":"Analis Pelaksana BDRS","kontak":"","jadwal":"Rotasi SIF 1-3"}'::jsonb, true)
on conflict (id) do update set nama = excluded.nama, atribut = excluded.atribut, status_aktif = true;

-- Contoh awal Restok, Stok Kantong & Permintaan BDRS (aman dilewati bila sudah ada)
insert into public.bdrs_restocks (id, tgl_restok, nama_utd, no_berita_acara, gol_darah, rhesus, komponen, jumlah_kantong, daftar_no_kantong, tgl_sadap, tgl_kadaluarsa, volume_ml, petugas_penerima, keterangan) values
  ('RST-001', current_date - 10, 'UTD PMI Kabupaten Karawang', 'BA/PMI-KRW/X/2026/081', 'O', 'Positif (+)', 'PRC', 6, 'KTG-O001, KTG-O002, KTG-O003, KTG-O004, KTG-O005, KTG-O006', current_date - 12, current_date + 20, 250, 'Budi Purnomo', 'Droping Rutin Mingguan'),
  ('RST-002', current_date - 5, 'UTD PMI Kabupaten Karawang', 'BA/PMI-KRW/X/2026/094', 'A', 'Positif (+)', 'PRC', 5, 'KTG-A001, KTG-A002, KTG-A003, KTG-A004, KTG-A005', current_date - 7, current_date + 25, 250, 'Luthfiyah Rohadatul Aisy, Amd.AK', 'Droping Tambahan')
on conflict (id) do nothing;

insert into public.bdrs_blood_bags (id, no_kantong, gol_darah, rhesus, komponen, volume_ml, tgl_sadap, tgl_kadaluarsa, asal_utd, status_kantong, restock_id, request_id) values
  ('BAG-001', 'KTG-O001', 'O', 'Positif (+)', 'PRC', 250, current_date - 25, current_date + 4, 'UTD PMI Kabupaten Karawang', 'Tersedia', 'RST-001', null),
  ('BAG-002', 'KTG-O002', 'O', 'Positif (+)', 'PRC', 250, current_date - 15, current_date + 18, 'UTD PMI Kabupaten Karawang', 'Tersedia', 'RST-001', null),
  ('BAG-003', 'KTG-O003', 'O', 'Positif (+)', 'WB', 350, current_date - 12, current_date + 22, 'UTD PMI Kabupaten Karawang', 'Tersedia', 'RST-001', null),
  ('BAG-004', 'KTG-O004', 'O', 'Negatif (-)', 'PRC', 250, current_date - 10, current_date + 24, 'UTD PMI Kabupaten Karawang', 'Tersedia', 'RST-001', null),
  ('BAG-005', 'KTG-O005', 'O', 'Positif (+)', 'FFP', 200, current_date - 10, current_date + 180, 'UTD PMI Kabupaten Karawang', 'Tersedia', 'RST-001', null),
  ('BAG-006', 'KTG-O006', 'O', 'Positif (+)', 'PRC', 250, current_date - 20, current_date + 12, 'UTD PMI Kabupaten Karawang', 'Terpakai', 'RST-001', 'PRM-001'),
  ('BAG-007', 'KTG-A001', 'A', 'Positif (+)', 'PRC', 250, current_date - 22, current_date + 5, 'UTD PMI Kabupaten Karawang', 'Tersedia', 'RST-002', null),
  ('BAG-008', 'KTG-A002', 'A', 'Positif (+)', 'PRC', 250, current_date - 7, current_date + 26, 'UTD PMI Kabupaten Karawang', 'Tersedia', 'RST-002', null),
  ('BAG-009', 'KTG-A003', 'A', 'Positif (+)', 'WB', 350, current_date - 7, current_date + 26, 'UTD PMI Kabupaten Karawang', 'Tersedia', 'RST-002', null),
  ('BAG-010', 'KTG-A004', 'A', 'Positif (+)', 'TC', 60, current_date - 2, current_date + 3, 'UTD PMI Kabupaten Karawang', 'Tersedia', 'RST-002', null),
  ('BAG-011', 'KTG-B001', 'B', 'Positif (+)', 'PRC', 250, current_date - 14, current_date + 19, 'UTD PMI Kabupaten Karawang', 'Tersedia', 'RST-002', null),
  ('BAG-012', 'KTG-B002', 'B', 'Positif (+)', 'WB', 350, current_date - 14, current_date + 19, 'UTD PMI Kabupaten Karawang', 'Tersedia', 'RST-002', null),
  ('BAG-013', 'KTG-B003', 'B', 'Positif (+)', 'FFP', 200, current_date - 14, current_date + 210, 'UTD PMI Kabupaten Karawang', 'Tersedia', 'RST-002', null),
  ('BAG-014', 'KTG-AB01', 'AB', 'Positif (+)', 'PRC', 250, current_date - 8, current_date + 25, 'UTD PMI Kabupaten Bekasi', 'Tersedia', 'RST-002', null),
  ('BAG-015', 'KTG-AB02', 'AB', 'Positif (+)', 'TC', 60, current_date - 1, current_date + 4, 'UTD PMI Kabupaten Bekasi', 'Tersedia', 'RST-002', null)
on conflict (id) do nothing;

insert into public.bdrs_requests (id, tgl_permintaan, no_rm, nama_pasien, jenis_kelamin, gol_darah, rhesus, komponen, jumlah_kantong, ruangan, dokter_pengirim, diagnosa, indikasi_transfusi, hb_pasien, petugas_pemeriksa, hasil_crossmatch, kantong_diberikan, status, tgl_selesai) values
  ('PRM-001', current_date, 'RM-2026-00142', 'Ny. Ratna Sari Dewi', 'Perempuan', 'O', 'Positif (+)', 'PRC', 1, 'Ruang PONEK / VK Bersalin', 'dr. Yandi Jayaprana, Sp.OG', 'Perdarahan Post Partum (HPP) ec Atonia Uteri', 'Hb 6.8 g/dL, Syok Hipovolemik', '6.8', 'Budi Purnomo', 'Mayor (-) Minor (-) Auto Control (-) -> Kompatibel', 'KTG-O006', 'Terpenuhi', now()),
  ('PRM-002', current_date, 'RM-2026-00189', 'Tn. Suhendar Atmaja', 'Laki-laki', 'A', 'Positif (+)', 'PRC', 2, 'Instalasi Gawat Darurat (IGD)', 'dr. Ryan Tresna Putra, Sp.PD', 'Anemia Gravis ec Melena / Perdarahan Saluran Cerna', 'Anemia Gravis Hb 5.4 g/dL', '5.4', 'Detia Eka Putri, A.Md.Kes', 'Mayor (-) Minor (-) -> Kompatibel', '', 'Siap Diambil', null),
  ('PRM-003', current_date, 'RM-2026-00205', 'Ny. Fitriani Kusuma', 'Perempuan', 'B', 'Positif (+)', 'PRC', 1, 'Instalasi Bedah Sentral (Kamar Operasi)', 'dr. Pasca Alfajra, Sp.OG', 'Kista Ovarium Permagna Pro Laparotomi', 'Persiapan Operasi Laparotomi', '9.2', 'Sultan Rahmat Kurniawan, A.Md.Kes', 'Sedang Proses Inkubasi', '', 'Pemeriksaan Crossmatch', null)
on conflict (id) do nothing;
