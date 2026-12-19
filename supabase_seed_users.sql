-- ============================================================================
-- SIM-YANMED RSUD Rengasdengklok — Template SQL Akun 15 Unit + Manajemen
-- ============================================================================
-- CATATAN KEAMANAN PENTING:
-- 1. JANGAN pernah menyimpan/push password asli ke repositori GitHub publik!
-- 2. Cara PALING DISARANKAN: gunakan tombol "Buat Akun 15 Unit + Manajemen"
--    di menu Hak Akses aplikasi (melalui Edge Function `admin-users`).
-- 3. Jika Anda memilih menjalankan SQL ini langsung di Supabase SQL Editor,
--    GANTI teks 'GANTI_PASSWORD_AMAN_MIN_8' di bawah dengan password sementara
--    pilihan Anda (minimal 8 karakter), lalu langsung jalankan di SQL Editor
--    TANPA menyimpannya kembali ke GitHub.
-- 4. Seluruh akun di bawah dapat login cukup dengan USERNAME (tanpa @email),
--    karena aplikasi memetakan username -> <username>@rsud-rengasdengklok.local.
-- ============================================================================

create extension if not exists pgcrypto with schema extensions;

do $$
declare
  v_default_password text := 'GANTI_PASSWORD_AMAN_MIN_8';
  v_domain constant text := 'rsud-rengasdengklok.local';
  v_rec record;
  v_email text;
  v_uid uuid;
begin
  if v_default_password = ('GANTI_PASSWORD_' || 'AMAN_MIN_8') or length(v_default_password) < 8 then
    raise exception 'Ganti nilai v_default_password di baris declare dengan password sementara minimal 8 karakter sebelum menjalankan script ini.';
  end if;

  for v_rec in
    select *
    from (values
      ('manajemen', 'dr. Hendra Wijaya, Sp.Rad',          'Kabid Pelayanan Medis',            'MANAJEMEN',   'ALL'),
      ('radiologi', 'Kepala Unit Radiologi',              'Kepala Unit Radiologi',            'KEPALA_UNIT', 'RAD'),
      ('lab',       'Koordinator Laboratorium',           'Koordinator Laboratorium',         'KEPALA_UNIT', 'LAB'),
      ('farmasi',   'Kepala Instalasi Farmasi',           'Kepala Instalasi Farmasi',         'KEPALA_UNIT', 'FAR'),
      ('gizi',      'Koordinator Gizi',                   'Koordinator Instalasi Gizi',       'KEPALA_UNIT', 'GIZ'),
      ('rehab',     'Koordinator Rehab Medik',            'Koordinator Rehab Medik',          'KEPALA_UNIT', 'REH'),
      ('bdrs',      'Koordinator Bank Darah (BDRS)',      'Koordinator BDRS',                 'KEPALA_UNIT', 'BDR'),
      ('rm',        'Koordinator Rekam Medis',            'Koordinator Rekam Medis',          'KEPALA_UNIT', 'RM'),
      ('cssd',      'Koordinator CSSD',                   'Koordinator CSSD',                 'KEPALA_UNIT', 'CSSD'),
      ('jenazah',   'Koordinator Pemulasaraan Jenazah',   'Koordinator Pemulasaraan Jenazah', 'KEPALA_UNIT', 'PJZ'),
      ('igd',       'Koordinator IGD 24 Jam',             'Koordinator IGD',                  'KEPALA_UNIT', 'IGD'),
      ('rajal',     'Koordinator Rawat Jalan',            'Koordinator Rawat Jalan',          'KEPALA_UNIT', 'RJ'),
      ('ranap',     'Koordinator Rawat Inap',             'Koordinator Rawat Inap',           'KEPALA_UNIT', 'RI'),
      ('icu',       'Koordinator ICU/PICU/NICU',          'Koordinator ICU/PICU/NICU',        'KEPALA_UNIT', 'ICU'),
      ('ibs',       'Koordinator Kamar Operasi (IBS)',    'Koordinator IBS',                  'KEPALA_UNIT', 'IBS'),
      ('vk',        'Koordinator VK / Kebidanan',         'Koordinator VK / Kebidanan',       'KEPALA_UNIT', 'VK')
    ) as t(username, nama_lengkap, jabatan, role, unit_code)
  loop
    v_email := v_rec.username || '@' || v_domain;

    select id into v_uid
    from auth.users
    where lower(email) = lower(v_email)
    limit 1;

    if v_uid is null then
      v_uid := gen_random_uuid();

      insert into auth.users (
        instance_id,
        id,
        aud,
        role,
        email,
        encrypted_password,
        email_confirmed_at,
        raw_app_meta_data,
        raw_user_meta_data,
        created_at,
        updated_at,
        confirmation_token,
        email_change,
        email_change_token_new,
        recovery_token
      ) values (
        '00000000-0000-0000-0000-000000000000',
        v_uid,
        'authenticated',
        'authenticated',
        v_email,
        extensions.crypt(v_default_password, extensions.gen_salt('bf')),
        now(),
        '{"provider":"email","providers":["email"]}'::jsonb,
        jsonb_build_object('username', v_rec.username, 'nama_lengkap', v_rec.nama_lengkap),
        now(),
        now(),
        '',
        '',
        '',
        ''
      );

      insert into auth.identities (
        id,
        user_id,
        identity_data,
        provider,
        provider_id,
        last_sign_in_at,
        created_at,
        updated_at
      ) values (
        gen_random_uuid(),
        v_uid,
        jsonb_build_object('sub', v_uid::text, 'email', v_email, 'email_verified', true, 'phone_verified', false),
        'email',
        v_uid::text,
        now(),
        now(),
        now()
      )
      on conflict (provider_id, provider) do nothing;
    end if;

    insert into public.profiles (
      id,
      username,
      nama_lengkap,
      jabatan,
      role,
      unit_code,
      status_aktif
    ) values (
      v_uid,
      v_rec.username,
      v_rec.nama_lengkap,
      v_rec.jabatan,
      v_rec.role,
      v_rec.unit_code,
      true
    )
    on conflict (username) do update
      set nama_lengkap = excluded.nama_lengkap,
          jabatan      = excluded.jabatan,
          role         = excluded.role,
          unit_code    = excluded.unit_code,
          status_aktif = true;
  end loop;
end $$;
