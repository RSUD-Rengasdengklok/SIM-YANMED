-- ============================================================================
-- SIM-YANMED RSUD Rengasdengklok — Seed Resmi 23 Dokter (12 Spesialis + 11 GP/IGD)
-- Jalankan script ini di Supabase Dashboard -> SQL Editor (aman dijalankan ulang)
-- ============================================================================

-- Hapus daftar dokter contoh lama agar diganti bersih dengan daftar resmi
delete from public.master_data where kategori = 'DOKTER' and id in ('DOC-DOK-001','DOC-DOK-002','DOC-DOK-003','DOC-DOK-004','DOC-DOK-005','DOC-DOK-006','DOC-DOK-007','DOC-DOK-008','DOC-DOK-009');

insert into public.master_data (id, kategori, unit_code, kode, nama, atribut, status_aktif) values
  ('DOC-DOK-001', 'DOKTER', 'ALL', 'DOK-001', 'dr. Erick Kristianto Adityatama, Sp.A', '{"nipSip":"503/6196/204/SIP.DS/IX/DPMPTSP/2025","spesialisasi":"Anak","kontak":"08112751774","jadwal":"On-Call Konsulen 24 Jam"}'::jsonb, true),
  ('DOC-DOK-002', 'DOKTER', 'ALL', 'DOK-002', 'dr. Rury Maharani Adna, Sp.PD', '{"nipSip":"503/9317/57/SIP.DS/XII/DPMPTSP/2025","spesialisasi":"Penyakit Dalam","kontak":"082390767706","jadwal":"On-Call Konsulen 24 Jam"}'::jsonb, true),
  ('DOC-DOK-003', 'DOKTER', 'ALL', 'DOK-003', 'dr. Ryan Tresna Putra, Sp.PD', '{"nipSip":"503/7553/240/SIP.DS/X/DPMPTSP/2025","spesialisasi":"Penyakit Dalam","kontak":"081281090024","jadwal":"On-Call Konsulen 24 Jam"}'::jsonb, true),
  ('DOC-DOK-004', 'DOKTER', 'ALL', 'DOK-004', 'dr. Ditto Ruldifar Pribadi, Sp.B', '{"nipSip":"503/7555/242/SIP.DS/X/DPMPTSP/2025","spesialisasi":"Bedah","kontak":"085384476294","jadwal":"On-Call Konsulen 24 Jam"}'::jsonb, true),
  ('DOC-DOK-005', 'DOKTER', 'ALL', 'DOK-005', 'dr. Yandi Jayaprana, Sp.OG', '{"nipSip":"503/8096/271/SIP.DS/XI/DPMPTSP/2025","spesialisasi":"Kebidanan & Kandungan","kontak":"0811170173","jadwal":"On-Call Konsulen 24 Jam"}'::jsonb, true),
  ('DOC-DOK-006', 'DOKTER', 'ALL', 'DOK-006', 'dr. Jeffri Syahputra, Sp.OG', '{"nipSip":"503/7292/231/SIP.DS/X/DPMPTSP/2025","spesialisasi":"Kebidanan & Kandungan","kontak":"082161399003","jadwal":"On-Call Konsulen 24 Jam"}'::jsonb, true),
  ('DOC-DOK-007', 'DOKTER', 'ALL', 'DOK-007', 'dr. Pasca Alfajra, Sp.OG', '{"nipSip":"503/5580/199/SIP.DS/VII/DPMPTSP/2026","spesialisasi":"Kebidanan & Kandungan","kontak":"082390171043","jadwal":"On-Call Konsulen 24 Jam"}'::jsonb, true),
  ('DOC-DOK-008', 'DOKTER', 'ALL', 'DOK-008', 'dr. Muhammad Husain, Sp.An', '{"nipSip":"","spesialisasi":"Anestesi","kontak":"","jadwal":"On-Call Konsulen 24 Jam"}'::jsonb, true),
  ('DOC-DOK-009', 'DOKTER', 'ALL', 'DOK-009', 'dr. Nurlisha Ardhilla, Sp.PK', '{"nipSip":"","spesialisasi":"Patologi Klinik","kontak":"","jadwal":"On-Call & Validasi Lab"}'::jsonb, true),
  ('DOC-DOK-010', 'DOKTER', 'ALL', 'DOK-010', 'dr. B Rexy Apriandi Wijaya, Sp.Rad', '{"nipSip":"","spesialisasi":"Radiologi","kontak":"","jadwal":"On-Call & Ekspertise 24 Jam"}'::jsonb, true),
  ('DOC-DOK-011', 'DOKTER', 'ALL', 'DOK-011', 'dr. Fitriani Tri Rahayu, Sp.N', '{"nipSip":"","spesialisasi":"Saraf","kontak":"","jadwal":"On-Call Konsulen 24 Jam"}'::jsonb, true),
  ('DOC-DOK-012', 'DOKTER', 'ALL', 'DOK-012', 'dr. Fuad Nashrullhaq Mulyana, Sp.An-TI', '{"nipSip":"","spesialisasi":"Anestesi","kontak":"","jadwal":"On-Call Konsulen 24 Jam"}'::jsonb, true),
  ('DOC-DOK-013', 'DOKTER', 'ALL', 'DOK-013', 'dr. Muhammad Shauma', '{"nipSip":"","spesialisasi":"Dokter Umum / IGD","kontak":"","jadwal":"Rotasi Shift IGD 24 Jam"}'::jsonb, true),
  ('DOC-DOK-014', 'DOKTER', 'ALL', 'DOK-014', 'dr. Aisyah Nuur Ramdhani', '{"nipSip":"","spesialisasi":"Dokter Umum / IGD","kontak":"","jadwal":"Rotasi Shift IGD 24 Jam"}'::jsonb, true),
  ('DOC-DOK-015', 'DOKTER', 'ALL', 'DOK-015', 'dr. Delia Putri Dzahri', '{"nipSip":"","spesialisasi":"Dokter Umum / IGD","kontak":"","jadwal":"Rotasi Shift IGD 24 Jam"}'::jsonb, true),
  ('DOC-DOK-016', 'DOKTER', 'ALL', 'DOK-016', 'dr. Asep Duta Amwalia', '{"nipSip":"","spesialisasi":"Dokter Umum / IGD","kontak":"","jadwal":"Rotasi Shift IGD 24 Jam"}'::jsonb, true),
  ('DOC-DOK-017', 'DOKTER', 'ALL', 'DOK-017', 'dr. Noval Fajrian Cipta', '{"nipSip":"","spesialisasi":"Dokter Umum / IGD","kontak":"","jadwal":"Rotasi Shift IGD 24 Jam"}'::jsonb, true),
  ('DOC-DOK-018', 'DOKTER', 'ALL', 'DOK-018', 'dr. Alda Rizqia Damayanty', '{"nipSip":"","spesialisasi":"Dokter Umum / IGD","kontak":"","jadwal":"Rotasi Shift IGD 24 Jam"}'::jsonb, true),
  ('DOC-DOK-019', 'DOKTER', 'ALL', 'DOK-019', 'dr. Annisya Permatasari', '{"nipSip":"","spesialisasi":"Dokter Umum / IGD","kontak":"","jadwal":"Rotasi Shift IGD 24 Jam"}'::jsonb, true),
  ('DOC-DOK-020', 'DOKTER', 'ALL', 'DOK-020', 'dr. Siti Suryani', '{"nipSip":"","spesialisasi":"Dokter Umum / IGD","kontak":"","jadwal":"Rotasi Shift IGD 24 Jam"}'::jsonb, true),
  ('DOC-DOK-021', 'DOKTER', 'ALL', 'DOK-021', 'dr. Galih Putra Pratama', '{"nipSip":"","spesialisasi":"Dokter Umum / IGD","kontak":"","jadwal":"Rotasi Shift IGD 24 Jam"}'::jsonb, true),
  ('DOC-DOK-022', 'DOKTER', 'ALL', 'DOK-022', 'dr. Thariq Muslim, M.H', '{"nipSip":"","spesialisasi":"Dokter Umum / IGD","kontak":"","jadwal":"Rotasi Shift IGD 24 Jam"}'::jsonb, true),
  ('DOC-DOK-023', 'DOKTER', 'ALL', 'DOK-023', 'dr. Noval Yufansa Pebrian', '{"nipSip":"","spesialisasi":"Dokter Umum / IGD","kontak":"","jadwal":"Rotasi Shift IGD 24 Jam"}'::jsonb, true)
on conflict (id) do update set
  kategori = excluded.kategori,
  unit_code = excluded.unit_code,
  kode = excluded.kode,
  nama = excluded.nama,
  atribut = excluded.atribut,
  status_aktif = true,
  updated_at = now();
