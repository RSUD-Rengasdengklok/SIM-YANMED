-- ============================================================================
-- MIGRASI MODUL IGD & PONEK (FLOWTRACK) — RSUD RENGASDENGKLOK
-- Jalankan sekali di Supabase SQL Editor (aman dijalankan ulang / idempoten).
-- Tidak menyimpan password/rahasia. DPJP spesialis tetap mengacu ke master_data
-- (23 dokter resmi RSUD) yang sudah ada.
-- ============================================================================

-- 1. Tabel Master Bed & Zona IGD / PONEK (21 bed / 6 zona)
create table if not exists public.igd_beds (
  bed_number text primary key,
  zone text not null check (zone in ('RESUSITASI', 'PONEK', 'KUNING_BEDAH', 'KUNING_MEDIK', 'HIJAU', 'ISOLASI')),
  zone_label text not null,
  capacity_type text not null default 'Observasi Umum',
  updated_at timestamptz not null default now()
);

-- 2. Tabel Master Tenaga Medis Khusus IGD & PONEK (GP, Perawat IGD, Bidan PONEK)
create table if not exists public.igd_staff (
  staff_id text primary key,
  nip_sip text not null default '',
  full_name text not null,
  category text not null check (category in ('DOKTER_IGD', 'PERAWAT_IGD', 'BIDAN_PONEK')),
  specialty_or_unit text not null default '',
  phone text not null default '',
  schedule text not null default '',
  status text not null default 'AKTIF' check (status in ('AKTIF', 'CUTI_NONAKTIF')),
  updated_at timestamptz not null default now()
);

-- 3. Tabel Pasien & Alur Layanan IGD / PONEK
create table if not exists public.igd_patients (
  id text primary key,
  mr_number text not null,
  name text not null,
  age integer not null default 0 check (age >= 0 and age <= 130),
  gender text not null default 'L' check (gender in ('L', 'P')),
  arrival_mode text not null default 'Datang Sendiri',
  chief_complaint text not null default '',
  kode_icd10 text not null default '',
  working_diagnosis text not null default '',
  triage text not null default 'KUNING' check (triage in ('MERAH', 'KUNING', 'HIJAU', 'HITAM')),
  zone text not null default 'KUNING_MEDIK' check (zone in ('RESUSITASI', 'PONEK', 'KUNING_BEDAH', 'KUNING_MEDIK', 'HIJAU', 'ISOLASI')),
  bed_number text not null default 'TRIASE',
  doctor_in_charge text not null default '',
  nurse_in_charge text not null default '',
  flow_stage text not null default 'TRIAGED' check (
    flow_stage in (
      'ARRIVED', 'TRIAGED', 'DOCTOR_ASSESSMENT', 'DIAGNOSTIC_AND_CONSULT',
      'DECISION_MADE', 'BOARDING_ADMISSION', 'COMPLETED'
    )
  ),
  timestamps jsonb not null default '{}'::jsonb,
  support_services jsonb not null default '{}'::jsonb,
  disposition text not null default 'PENDING' check (disposition in ('PENDING', 'RAWAT_INAP', 'PULANG', 'RUJUK', 'MENINGGAL')),
  target_ward text not null default '',
  bottleneck_reason text not null default '',
  notes text not null default '',
  updated_at timestamptz not null default now()
);

create index if not exists idx_igd_patients_stage_zone on public.igd_patients(flow_stage, zone);
create index if not exists idx_igd_patients_bed_active on public.igd_patients(bed_number) where flow_stage <> 'COMPLETED';

-- 4. Helper hak akses modul IGD & PONEK
create or replace function public.can_access_igd()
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
        unit_code in ('ALL', 'IGD', 'VK', 'RI', 'ICU', 'IBS')
        or role in ('SUPER_ADMIN', 'MANAJEMEN')
      )
  );
$$;

create or replace function public.can_write_igd()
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
        unit_code in ('ALL', 'IGD', 'VK')
        or role in ('SUPER_ADMIN', 'MANAJEMEN')
      )
  );
$$;

create or replace function public.can_manage_igd_masters()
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
        or (role = 'KEPALA_UNIT' and unit_code in ('IGD', 'VK', 'ALL'))
      )
  );
$$;

-- 5. Row Level Security (RLS) ketat
alter table public.igd_beds enable row level security;
alter table public.igd_staff enable row level security;
alter table public.igd_patients enable row level security;

drop policy if exists "igd_beds_select" on public.igd_beds;
drop policy if exists "igd_beds_manage" on public.igd_beds;
create policy "igd_beds_select" on public.igd_beds
  for select to authenticated using (public.can_access_igd());
create policy "igd_beds_manage" on public.igd_beds
  for all to authenticated
  using (public.can_manage_igd_masters())
  with check (public.can_manage_igd_masters());

drop policy if exists "igd_staff_select" on public.igd_staff;
drop policy if exists "igd_staff_manage" on public.igd_staff;
create policy "igd_staff_select" on public.igd_staff
  for select to authenticated using (public.can_access_igd());
create policy "igd_staff_manage" on public.igd_staff
  for all to authenticated
  using (public.can_manage_igd_masters())
  with check (public.can_manage_igd_masters());

drop policy if exists "igd_patients_select" on public.igd_patients;
drop policy if exists "igd_patients_insert" on public.igd_patients;
drop policy if exists "igd_patients_update" on public.igd_patients;
drop policy if exists "igd_patients_delete" on public.igd_patients;
create policy "igd_patients_select" on public.igd_patients
  for select to authenticated using (public.can_access_igd());
create policy "igd_patients_insert" on public.igd_patients
  for insert to authenticated with check (public.can_write_igd());
create policy "igd_patients_update" on public.igd_patients
  for update to authenticated using (public.can_write_igd()) with check (public.can_write_igd());
create policy "igd_patients_delete" on public.igd_patients
  for delete to authenticated using (public.can_manage_igd_masters());

-- 6. RPC publik read-only untuk Layar TV Monitoring IGD & PONEK (halaman Login & TV)
create or replace function public.get_igd_public_tv()
returns jsonb
language plpgsql
stable
security definer
set search_path = public
as $$
declare
  v_total_beds integer;
  v_active_rows jsonb;
  v_active_count integer;
  v_red_count integer;
  v_yellow_count integer;
  v_green_ponek_count integer;
  v_boarding_count integer;
begin
  select count(*) into v_total_beds from public.igd_beds;

  select
    count(*) filter (where flow_stage <> 'COMPLETED'),
    count(*) filter (where flow_stage <> 'COMPLETED' and triage = 'MERAH'),
    count(*) filter (where flow_stage <> 'COMPLETED' and triage = 'KUNING'),
    count(*) filter (where flow_stage <> 'COMPLETED' and (triage = 'HIJAU' or zone = 'PONEK')),
    count(*) filter (where flow_stage <> 'COMPLETED' and (flow_stage = 'BOARDING_ADMISSION' or (disposition = 'RAWAT_INAP' and coalesce(timestamps->>'decisionAt', '') <> '')))
  into v_active_count, v_red_count, v_yellow_count, v_green_ponek_count, v_boarding_count
  from public.igd_patients;

  select coalesce(jsonb_agg(
    jsonb_build_object(
      'id', p.id,
      'mrNumber', p.mr_number,
      'name', p.name,
      'age', p.age,
      'gender', p.gender,
      'triage', p.triage,
      'zone', p.zone,
      'bedNumber', p.bed_number,
      'doctorInCharge', p.doctor_in_charge,
      'nurseInCharge', p.nurse_in_charge,
      'flowStage', p.flow_stage,
      'timestamps', p.timestamps,
      'supportServices', p.support_services,
      'disposition', p.disposition,
      'targetWard', p.target_ward,
      'bottleneckReason', p.bottleneck_reason
    )
    order by
      case p.triage when 'MERAH' then 1 when 'KUNING' then 2 when 'HIJAU' then 3 else 4 end,
      coalesce(nullif(p.timestamps->>'arrivalAt', '')::timestamptz, p.updated_at) asc
  ), '[]'::jsonb)
  into v_active_rows
  from public.igd_patients p
  where p.flow_stage <> 'COMPLETED';

  return jsonb_build_object(
    'serverTime', now(),
    'totalBeds', coalesce(v_total_beds, 0),
    'summary', jsonb_build_object(
      'activeCount', coalesce(v_active_count, 0),
      'redCount', coalesce(v_red_count, 0),
      'yellowCount', coalesce(v_yellow_count, 0),
      'greenAndPonekCount', coalesce(v_green_ponek_count, 0),
      'boardingCount', coalesce(v_boarding_count, 0),
      'freeBeds', greatest(0, coalesce(v_total_beds, 0) - coalesce(v_active_count, 0))
    ),
    'patients', v_active_rows
  );
end;
$$;

-- 7. Least-privilege explicit GRANTs (mengatasi error permission denied di UtiYanmed)
grant usage on schema public to anon, authenticated, service_role;
grant select, insert, update, delete on public.igd_beds, public.igd_staff, public.igd_patients to authenticated, service_role;
grant execute on function public.can_access_igd() to authenticated;
grant execute on function public.can_write_igd() to authenticated;
grant execute on function public.can_manage_igd_masters() to authenticated;
grant execute on function public.get_igd_public_tv() to anon, authenticated, service_role;

-- 8. Seed Idempoten: 21 Bed / 6 Zona IGD & PONEK
insert into public.igd_beds (bed_number, zone, zone_label, capacity_type) values
  ('RES-01', 'RESUSITASI', 'Zona Merah (Resusitasi)', 'Resusitasi Kritis'),
  ('RES-02', 'RESUSITASI', 'Zona Merah (Resusitasi)', 'Resusitasi Kritis'),
  ('RES-03', 'RESUSITASI', 'Zona Merah (Resusitasi)', 'Resusitasi Kritis'),
  ('KB-01', 'KUNING_BEDAH', 'Zona Kuning Bedah', 'Trauma & Bedah'),
  ('KB-02', 'KUNING_BEDAH', 'Zona Kuning Bedah', 'Trauma & Bedah'),
  ('KB-03', 'KUNING_BEDAH', 'Zona Kuning Bedah', 'Trauma & Bedah'),
  ('KB-04', 'KUNING_BEDAH', 'Zona Kuning Bedah', 'Trauma & Bedah'),
  ('KM-01', 'KUNING_MEDIK', 'Zona Kuning Non-Bedah', 'Observasi Medik'),
  ('KM-02', 'KUNING_MEDIK', 'Zona Kuning Non-Bedah', 'Observasi Medik'),
  ('KM-03', 'KUNING_MEDIK', 'Zona Kuning Non-Bedah', 'Observasi Medik'),
  ('KM-04', 'KUNING_MEDIK', 'Zona Kuning Non-Bedah', 'Observasi Medik'),
  ('KM-05', 'KUNING_MEDIK', 'Zona Kuning Non-Bedah', 'Observasi Medik'),
  ('HJ-01', 'HIJAU', 'Zona Hijau (Non-Urgent)', 'Tindakan Ringan'),
  ('HJ-02', 'HIJAU', 'Zona Hijau (Non-Urgent)', 'Tindakan Ringan'),
  ('HJ-03', 'HIJAU', 'Zona Hijau (Non-Urgent)', 'Tindakan Ringan'),
  ('HJ-04', 'HIJAU', 'Zona Hijau (Non-Urgent)', 'Tindakan Ringan'),
  ('PNK-01', 'PONEK', 'Zona PONEK (Maternal & Neonatal)', 'Kebidanan Darurat'),
  ('PNK-02', 'PONEK', 'Zona PONEK (Maternal & Neonatal)', 'Kebidanan Darurat'),
  ('PNK-03', 'PONEK', 'Zona PONEK (Maternal & Neonatal)', 'Neonatal / Inkubator'),
  ('ISO-01', 'ISOLASI', 'Zona Isolasi Tekanan Negatif', 'Isolasi Airborne'),
  ('ISO-02', 'ISOLASI', 'Zona Isolasi Tekanan Negatif', 'Isolasi Infeksius')
on conflict (bed_number) do nothing;

-- 9. Seed Idempoten: 9 Tenaga Medis IGD & PONEK
insert into public.igd_staff (staff_id, nip_sip, full_name, category, specialty_or_unit, phone, schedule, status) values
  ('MED-008', '19910415 201801 1 011', 'dr. Aditya Pratama', 'DOKTER_IGD', 'Dokter Umum Jaga IGD', '0813-9902-2001', 'Shift Pagi / Siang', 'AKTIF'),
  ('MED-009', '19920722 201901 2 014', 'dr. Melati Kusuma', 'DOKTER_IGD', 'Dokter Umum Jaga IGD & PONEK', '0813-9902-2002', 'Shift Siang / Malam', 'AKTIF'),
  ('MED-010', '19931205 202001 1 018', 'dr. Fajar Nugraha', 'DOKTER_IGD', 'Dokter Umum Jaga IGD', '0813-9902-2003', 'Shift Malam / Pagi', 'AKTIF'),
  ('MED-011', '19880112 201201 1 009', 'Ns. Hendra Wijaya, S.Kep', 'PERAWAT_IGD', 'Koordinator Keperawatan IGD', '0815-7703-3001', 'Shift Pagi & Supervisi', 'AKTIF'),
  ('MED-012', '19940318 201903 2 012', 'Ns. Ratna Sari, S.Kep', 'PERAWAT_IGD', 'Perawat Pelaksana Zona Resusitasi & Medik', '0815-7703-3002', 'Shift Pagi / Siang', 'AKTIF'),
  ('MED-013', '19930829 201803 1 015', 'Ns. Bambang Wijaya, S.Kep', 'PERAWAT_IGD', 'Perawat Pelaksana Zona Bedah & Isolasi', '0815-7703-3003', 'Shift Siang / Malam', 'AKTIF'),
  ('MED-014', '19960507 202103 2 020', 'Ns. Siska Amelia, S.Kep', 'PERAWAT_IGD', 'Perawat Pelaksana Triase & Zona Hijau', '0815-7703-3004', 'Shift Pagi / Malam', 'AKTIF'),
  ('MED-015', '19941011 201903 2 016', 'Bd. Dewi Lestari, S.Tr.Keb', 'BIDAN_PONEK', 'Bidan Koordinator PONEK & Maternal', '0816-6604-4001', 'Shift Pagi / Siang', 'AKTIF'),
  ('MED-016', '19961224 202103 2 022', 'Bd. Nisa Fitriani, A.Md.Keb', 'BIDAN_PONEK', 'Bidan Pelaksana PONEK & Neonatal', '0816-6604-4002', 'Shift Siang / Malam', 'AKTIF')
on conflict (staff_id) do nothing;

-- 10. Seed Idempoten: 6 Skenario Pasien IGD & PONEK (dengan kode ICD-10 & DPJP resmi RSUD)
insert into public.igd_patients (
  id, mr_number, name, age, gender, arrival_mode, chief_complaint, kode_icd10, working_diagnosis,
  triage, zone, bed_number, doctor_in_charge, nurse_in_charge, flow_stage,
  timestamps, support_services, disposition, target_ward, bottleneck_reason, notes
) values
  (
    'IGD-1001', 'RM-260891', 'Tn. H. Karmana Wijaya', 62, 'L', 'Ambulans/SPGDT',
    'Nyeri dada kiri menjalar ke rahang & keringat dingin sejak 2 jam SMRS', 'I21.0',
    'STEMI Anterior Killip II + Krisis Hipertensi',
    'MERAH', 'RESUSITASI', 'RES-01', 'dr. Aditya Pratama', 'Ns. Ratna Sari, S.Kep', 'BOARDING_ADMISSION',
    jsonb_build_object(
      'arrivalAt', to_char((now() - interval '6 hours 35 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'triageAt', to_char((now() - interval '6 hours 34 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'doctorSeenAt', to_char((now() - interval '6 hours 32 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'diagnosticOrderAt', to_char((now() - interval '6 hours 15 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'diagnosticResultAt', to_char((now() - interval '5 hours 20 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'consultRequestedAt', to_char((now() - interval '5 hours 10 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'consultAnsweredAt', to_char((now() - interval '4 hours 25 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'decisionAt', to_char((now() - interval '4 hours 15 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'departureAt', ''
    ),
    jsonb_build_object(
      'lab', jsonb_build_object('status', 'COMPLETED', 'note', 'Troponin I meningkat (4.8 ng/mL)', 'updatedAt', to_char((now() - interval '320 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')),
      'radiology', jsonb_build_object('status', 'COMPLETED', 'note', 'Ro Thorax: Kardiomegali + Kongesti Paru', 'updatedAt', to_char((now() - interval '310 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')),
      'pharmacy', jsonb_build_object('status', 'COMPLETED', 'note', 'Loading DAPT, Heparin & Nitrat IV', 'updatedAt', to_char((now() - interval '290 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')),
      'specialistConsult', jsonb_build_object('status', 'COMPLETED', 'specialistName', 'dr. Ryan Tresna Putra, Sp.PD', 'note', 'Acc Rawat ICU / ICCU segera', 'updatedAt', to_char((now() - interval '265 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
    ),
    'RAWAT_INAP', 'ICU', 'Menunggu Bed Rawat Inap Penuh',
    'Pasien tertahan boarding > 6 jam karena bed ICU masih proses dekontaminasi.'
  ),
  (
    'IGD-1002', 'RM-260892', 'Ny. Siti Nurlaela', 29, 'P', 'Rujukan Puskesmas/RS',
    'Hamil 38 minggu, kejang 1x di rumah, tekanan darah 190/120 mmHg', 'O15.0',
    'G2P1A0 Hamil 38 Minggu + Eklamsia + Gawat Janin',
    'MERAH', 'PONEK', 'PNK-01', 'dr. Melati Kusuma', 'Bd. Dewi Lestari, S.Tr.Keb', 'BOARDING_ADMISSION',
    jsonb_build_object(
      'arrivalAt', to_char((now() - interval '4 hours 40 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'triageAt', to_char((now() - interval '4 hours 39 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'doctorSeenAt', to_char((now() - interval '4 hours 37 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'diagnosticOrderAt', to_char((now() - interval '4 hours 20 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'diagnosticResultAt', to_char((now() - interval '3 hours 40 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'consultRequestedAt', to_char((now() - interval '3 hours 35 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'consultAnsweredAt', to_char((now() - interval '2 hours 50 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'decisionAt', to_char((now() - interval '2 hours 40 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'departureAt', ''
    ),
    jsonb_build_object(
      'lab', jsonb_build_object('status', 'COMPLETED', 'note', 'Proteinuria +3, Trombosit 98.000', 'updatedAt', to_char((now() - interval '220 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')),
      'radiology', jsonb_build_object('status', 'NONE', 'note', '-', 'updatedAt', ''),
      'pharmacy', jsonb_build_object('status', 'COMPLETED', 'note', 'Regimen MgSO4 & Nifedipin', 'updatedAt', to_char((now() - interval '210 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')),
      'specialistConsult', jsonb_build_object('status', 'COMPLETED', 'specialistName', 'dr. Yandi Jayaprana, Sp.OG', 'note', 'Cito SC di Kamar Operasi', 'updatedAt', to_char((now() - interval '170 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
    ),
    'RAWAT_INAP', 'KAMAR_OPERASI', 'Observasi Klinis Lanjutan',
    'Stabilisasi tekanan darah pra-induksi anestesi dan persiapan OK Cito.'
  ),
  (
    'IGD-1003', 'RM-260893', 'Tn. Dedi Supriyadi', 34, 'L', 'Ambulans/SPGDT',
    'Luka robek paha kanan & deformitas tungkai pasca KLL di Jalur Pantura', 'S82.2',
    'Open Fracture Tibia Fibula Dextra Grade IIIA + CKR',
    'KUNING', 'KUNING_BEDAH', 'KB-01', 'dr. Aditya Pratama', 'Ns. Bambang Wijaya, S.Kep', 'DIAGNOSTIC_AND_CONSULT',
    jsonb_build_object(
      'arrivalAt', to_char((now() - interval '3 hours 15 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'triageAt', to_char((now() - interval '3 hours 13 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'doctorSeenAt', to_char((now() - interval '3 hours 9 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'diagnosticOrderAt', to_char((now() - interval '2 hours 50 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'diagnosticResultAt', to_char((now() - interval '1 hours 45 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'consultRequestedAt', to_char((now() - interval '1 hours 40 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'consultAnsweredAt', '',
      'decisionAt', '',
      'departureAt', ''
    ),
    jsonb_build_object(
      'lab', jsonb_build_object('status', 'COMPLETED', 'note', 'Hb 10.8 g/dL, Gol Darah O+', 'updatedAt', to_char((now() - interval '110 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')),
      'radiology', jsonb_build_object('status', 'COMPLETED', 'note', 'Ro Cruris Dextra & CT Kepala selesai', 'updatedAt', to_char((now() - interval '105 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')),
      'pharmacy', jsonb_build_object('status', 'COMPLETED', 'note', 'Ketorolac IV, Ceftriaxone 2g, ATS/Tetagam', 'updatedAt', to_char((now() - interval '120 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')),
      'specialistConsult', jsonb_build_object('status', 'IN_PROGRESS', 'specialistName', 'dr. Ditto Ruldifar Pribadi, Sp.B', 'note', 'Menunggu jawaban konsul jadwal debridement', 'updatedAt', to_char((now() - interval '100 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
    ),
    'PENDING', 'KAMAR_OPERASI', 'Menunggu Jawaban Konsul DPJP',
    'Bidai spalk sudah terpasang, perdarahan aktif terkontrol.'
  ),
  (
    'IGD-1004', 'RM-260894', 'Ny. Hj. Mimin Mintarsih', 57, 'P', 'Datang Sendiri',
    'Lemas seluruh tubuh, mual muntah, riwayat DM tidak terkontrol', 'E11.1',
    'Ketoasidosis Diabetikum (KAD) + Dehidrasi Sedang-Berat',
    'KUNING', 'KUNING_MEDIK', 'KM-01', 'dr. Melati Kusuma', 'Ns. Ratna Sari, S.Kep', 'BOARDING_ADMISSION',
    jsonb_build_object(
      'arrivalAt', to_char((now() - interval '5 hours 10 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'triageAt', to_char((now() - interval '5 hours 8 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'doctorSeenAt', to_char((now() - interval '5 hours 4 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'diagnosticOrderAt', to_char((now() - interval '4 hours 45 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'diagnosticResultAt', to_char((now() - interval '3 hours 30 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'consultRequestedAt', to_char((now() - interval '3 hours 20 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'consultAnsweredAt', to_char((now() - interval '2 hours 30 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'decisionAt', to_char((now() - interval '2 hours 20 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'departureAt', ''
    ),
    jsonb_build_object(
      'lab', jsonb_build_object('status', 'COMPLETED', 'note', 'GDS 486 mg/dL, Keton darah (+), AGD Asidosis', 'updatedAt', to_char((now() - interval '210 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')),
      'radiology', jsonb_build_object('status', 'COMPLETED', 'note', 'Ro Thorax dalam batas normal', 'updatedAt', to_char((now() - interval '200 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')),
      'pharmacy', jsonb_build_object('status', 'COMPLETED', 'note', 'Rehidrasi NaCl 0.9% + Drip Insulin', 'updatedAt', to_char((now() - interval '195 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')),
      'specialistConsult', jsonb_build_object('status', 'COMPLETED', 'specialistName', 'dr. Rury Maharani Adna, Sp.PD', 'note', 'Rawat HCU untuk koreksi elektrolit & drip insulin', 'updatedAt', to_char((now() - interval '150 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
    ),
    'RAWAT_INAP', 'HCU', 'Menunggu Bed Rawat Inap Penuh',
    'Menunggu pasien HCU pindah ke Bangsal Penyakit Dalam.'
  ),
  (
    'IGD-1005', 'RM-260895', 'An. Rizky Ramadhan', 9, 'L', 'Datang Sendiri',
    'Demam tinggi 4 hari, mimisan 1x pagi tadi, nyeri ulu hati', 'A91',
    'DHF Grade II (Demam Berdarah Dengue dengan Warning Signs)',
    'KUNING', 'KUNING_MEDIK', 'KM-02', 'dr. Aditya Pratama', 'Ns. Siska Amelia, S.Kep', 'DIAGNOSTIC_AND_CONSULT',
    jsonb_build_object(
      'arrivalAt', to_char((now() - interval '1 hours 50 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'triageAt', to_char((now() - interval '1 hours 48 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'doctorSeenAt', to_char((now() - interval '1 hours 44 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'diagnosticOrderAt', to_char((now() - interval '1 hours 30 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'diagnosticResultAt', '',
      'consultRequestedAt', '',
      'consultAnsweredAt', '',
      'decisionAt', '',
      'departureAt', ''
    ),
    jsonb_build_object(
      'lab', jsonb_build_object('status', 'IN_PROGRESS', 'note', 'Darah Rutin Serial & NS1/IgG IgM Dengue', 'updatedAt', to_char((now() - interval '90 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')),
      'radiology', jsonb_build_object('status', 'NONE', 'note', '-', 'updatedAt', ''),
      'pharmacy', jsonb_build_object('status', 'COMPLETED', 'note', 'Infus RL 5 ml/kgBB/jam & Paracetamol IV', 'updatedAt', to_char((now() - interval '85 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')),
      'specialistConsult', jsonb_build_object('status', 'NONE', 'specialistName', 'dr. Erick Kristianto Adityatama, Sp.A', 'note', 'Menunggu hasil trombosit & hematokrit terbaru', 'updatedAt', '')
    ),
    'PENDING', 'BANGSAL_UMUM', 'Menunggu Hasil Lab/Radiologi',
    'Observasi tanda syok dan perdarahan mukosa.'
  ),
  (
    'IGD-1006', 'RM-260896', 'Tn. Asep Saepudin', 48, 'L', 'Rujukan Puskesmas/RS',
    'Batuk darah segar ±100 cc, sesak napas, riwayat TB tidak tuntas', 'A15.0',
    'Hemoptisis Ec Susp. TB Paru Relaps + Pneumonia',
    'KUNING', 'ISOLASI', 'ISO-01', 'dr. Melati Kusuma', 'Ns. Bambang Wijaya, S.Kep', 'DECISION_MADE',
    jsonb_build_object(
      'arrivalAt', to_char((now() - interval '3 hours 40 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'triageAt', to_char((now() - interval '3 hours 38 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'doctorSeenAt', to_char((now() - interval '3 hours 35 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'diagnosticOrderAt', to_char((now() - interval '3 hours 15 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'diagnosticResultAt', to_char((now() - interval '2 hours 10 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'consultRequestedAt', to_char((now() - interval '2 hours') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'consultAnsweredAt', to_char((now() - interval '1 hours 15 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'decisionAt', to_char((now() - interval '1 hours 5 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'),
      'departureAt', ''
    ),
    jsonb_build_object(
      'lab', jsonb_build_object('status', 'COMPLETED', 'note', 'Hb 11.2, Leukosit 14.500, TCM diproses', 'updatedAt', to_char((now() - interval '130 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')),
      'radiology', jsonb_build_object('status', 'COMPLETED', 'note', 'Ro Thorax: Kavitas & Infiltrat Apex Bilateral', 'updatedAt', to_char((now() - interval '125 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')),
      'pharmacy', jsonb_build_object('status', 'COMPLETED', 'note', 'Asam Traneksamat IV & O2 Nasal Kanul', 'updatedAt', to_char((now() - interval '140 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"')),
      'specialistConsult', jsonb_build_object('status', 'COMPLETED', 'specialistName', 'dr. Ryan Tresna Putra, Sp.PD', 'note', 'Acc Rawat Ruang Isolasi Tekanan Negatif', 'updatedAt', to_char((now() - interval '75 minutes') at time zone 'UTC', 'YYYY-MM-DD"T"HH24:MI:SS"Z"'))
    ),
    'RAWAT_INAP', 'ISOLASI_INAP', 'Menunggu Bed Rawat Inap Penuh',
    'Menunggu konfirmasi kesiapan kamar Isolasi Rawat Inap.'
  )
on conflict (id) do nothing;
