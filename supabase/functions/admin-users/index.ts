import { createClient } from 'npm:@supabase/supabase-js@2';

const INTERNAL_EMAIL_DOMAIN = 'rsud-rengasdengklok.local';

const ALLOWED_ORIGINS = [
  'https://rsud-rengasdengklok.github.io',
  'http://localhost:3000',
  'http://localhost:5173',
];

const VALID_ROLES = ['SUPER_ADMIN', 'MANAJEMEN', 'KEPALA_UNIT', 'STAF_UNIT'] as const;
const VALID_UNITS = [
  'ALL', 'RAD', 'LAB', 'FAR', 'GIZ', 'REH', 'BDR', 'RM', 'CSSD', 'PJZ',
  'IGD', 'RJ', 'RI', 'ICU', 'IBS', 'VK',
] as const;

const VALID_RANAP_ZONES = ['Z01', 'Z02', 'Z03', 'Z04', 'Z05'] as const;

interface UnitAccountPreset {
  username: string;
  namaLengkap: string;
  jabatan: string;
  role: 'MANAJEMEN' | 'KEPALA_UNIT' | 'STAF_UNIT';
  unitCode: string;
  ranapZone?: string | null;
}

const ALL_UNIT_ACCOUNTS: UnitAccountPreset[] = [
  { username: 'manajemen', namaLengkap: 'dr. Hendra Wijaya, Sp.Rad', jabatan: 'Kabid Pelayanan Medis', role: 'MANAJEMEN', unitCode: 'ALL' },
  { username: 'radiologi', namaLengkap: 'Kepala Unit Radiologi', jabatan: 'Kepala Unit Radiologi', role: 'KEPALA_UNIT', unitCode: 'RAD' },
  { username: 'lab', namaLengkap: 'Koordinator Laboratorium', jabatan: 'Koordinator Laboratorium', role: 'KEPALA_UNIT', unitCode: 'LAB' },
  { username: 'farmasi', namaLengkap: 'Kepala Instalasi Farmasi', jabatan: 'Kepala Instalasi Farmasi', role: 'KEPALA_UNIT', unitCode: 'FAR' },
  { username: 'gizi', namaLengkap: 'Koordinator Gizi', jabatan: 'Koordinator Instalasi Gizi', role: 'KEPALA_UNIT', unitCode: 'GIZ' },
  { username: 'rehab', namaLengkap: 'Koordinator Rehab Medik', jabatan: 'Koordinator Rehab Medik', role: 'KEPALA_UNIT', unitCode: 'REH' },
  { username: 'bdrs', namaLengkap: 'Koordinator Bank Darah (BDRS)', jabatan: 'Koordinator BDRS', role: 'KEPALA_UNIT', unitCode: 'BDR' },
  { username: 'rm', namaLengkap: 'Koordinator Rekam Medis', jabatan: 'Koordinator Rekam Medis', role: 'KEPALA_UNIT', unitCode: 'RM' },
  { username: 'cssd', namaLengkap: 'Koordinator CSSD', jabatan: 'Koordinator CSSD', role: 'KEPALA_UNIT', unitCode: 'CSSD' },
  { username: 'jenazah', namaLengkap: 'Koordinator Pemulasaraan Jenazah', jabatan: 'Koordinator Pemulasaraan Jenazah', role: 'KEPALA_UNIT', unitCode: 'PJZ' },
  { username: 'igd', namaLengkap: 'Koordinator IGD 24 Jam', jabatan: 'Koordinator IGD', role: 'KEPALA_UNIT', unitCode: 'IGD' },
  { username: 'rajal', namaLengkap: 'Koordinator Rawat Jalan', jabatan: 'Koordinator Rawat Jalan', role: 'KEPALA_UNIT', unitCode: 'RJ' },
  { username: 'ranap', namaLengkap: 'Kepala Unit Rawat Inap', jabatan: 'Kepala Unit Rawat Inap', role: 'KEPALA_UNIT', unitCode: 'RI', ranapZone: null },
  { username: 'icu', namaLengkap: 'Koordinator ICU/PICU/NICU', jabatan: 'Koordinator ICU/PICU/NICU', role: 'KEPALA_UNIT', unitCode: 'ICU' },
  { username: 'ibs', namaLengkap: 'Koordinator Kamar Operasi (IBS)', jabatan: 'Koordinator IBS', role: 'KEPALA_UNIT', unitCode: 'IBS' },
  { username: 'vk', namaLengkap: 'Koordinator VK / Kebidanan', jabatan: 'Koordinator VK / Kebidanan', role: 'KEPALA_UNIT', unitCode: 'VK' },
  { username: 'koord_fatmawati', namaLengkap: 'Koordinator Zona Fatmawati', jabatan: 'Koordinator Zona Fatmawati (Lt. 3 · KIA)', role: 'STAF_UNIT', unitCode: 'RI', ranapZone: 'Z01' },
  { username: 'koord_soekarni', namaLengkap: 'Koordinator Zona Soekarni', jabatan: 'Koordinator Zona Soekarni (Lt. 4 · Dewasa Laki-laki)', role: 'STAF_UNIT', unitCode: 'RI', ranapZone: 'Z02' },
  { username: 'koord_syahrir', namaLengkap: 'Koordinator Zona Sutan Syahrir', jabatan: 'Koordinator Zona Sutan Syahrir (Lt. 5 · Anak)', role: 'STAF_UNIT', unitCode: 'RI', ranapZone: 'Z03' },
  { username: 'koord_soekarno', namaLengkap: 'Koordinator Zona Soekarno', jabatan: 'Koordinator Zona Soekarno (Lt. 6 · VVIP/VIP/Kelas 1)', role: 'STAF_UNIT', unitCode: 'RI', ranapZone: 'Z04' },
  { username: 'koord_hatta', namaLengkap: 'Koordinator Zona M. Hatta', jabatan: 'Koordinator Zona M. Hatta (Lt. 5 · Dewasa Perempuan)', role: 'STAF_UNIT', unitCode: 'RI', ranapZone: 'Z05' },
  { username: 'bidan_ponek', namaLengkap: 'Bd. Dewi Lestari, S.Tr.Keb', jabatan: 'Bidan Koordinator PONEK', role: 'STAF_UNIT', unitCode: 'VK' },
];

function sanitizeUsername(raw: string): string {
  return raw.trim().toLowerCase().replace(/[^a-z0-9._-]/g, '');
}

function toAuthEmail(username: string, rawEmail?: string): string {
  const email = (rawEmail || '').trim().toLowerCase();
  if (email && email.includes('@')) return email;
  const clean = sanitizeUsername(username);
  return clean ? `${clean}@${INTERNAL_EMAIL_DOMAIN}` : '';
}

function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') || '';
  const allowOrigin =
    ALLOWED_ORIGINS.includes(origin) || /^https:\/\/[a-z0-9-]+\.run\.app$/.test(origin)
      ? origin
      : ALLOWED_ORIGINS[0];
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Vary': 'Origin',
  };
}

function jsonResp(req: Request, body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: { ...corsHeaders(req), 'Content-Type': 'application/json' },
  });
}

Deno.serve(async (req: Request) => {
  if (req.method === 'OPTIONS') {
    return new Response('ok', { headers: corsHeaders(req) });
  }

  try {
    const supabaseUrl = Deno.env.get('SUPABASE_URL') || '';
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY') || '';
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY') || '';
    const authHeader = req.headers.get('Authorization') || '';

    if (!supabaseUrl || !anonKey || !serviceRoleKey) {
      return jsonResp(req, { error: 'Variabel server Supabase (URL/Anon/Service Role Key) belum tersedia di Edge Function.' }, 500);
    }

    if (!authHeader.startsWith('Bearer ')) {
      return jsonResp(req, { error: 'Autentikasi diperlukan.' }, 401);
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
      auth: { autoRefreshToken: false, persistSession: false },
    });
    const { data: userData, error: authErr } = await userClient.auth.getUser();
    if (authErr || !userData?.user) {
      return jsonResp(req, { error: `Token sesi tidak valid: ${authErr?.message || 'unauthorized'}` }, 401);
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey, {
      auth: { autoRefreshToken: false, persistSession: false },
    });

    // Read caller profile using userClient first (self-read RLS), fallback to adminClient
    let { data: actorProfile, error: actorErr } = await userClient
      .from('profiles')
      .select('id, username, nama_lengkap, role, status_aktif')
      .eq('id', userData.user.id)
      .maybeSingle();

    if (actorErr || !actorProfile) {
      const fallback = await adminClient
        .from('profiles')
        .select('id, username, nama_lengkap, role, status_aktif')
        .eq('id', userData.user.id)
        .maybeSingle();
      actorProfile = fallback.data;
      actorErr = fallback.error;
    }

    if (actorErr) {
      return jsonResp(req, { error: `Gagal membaca profil akun aktif: ${actorErr.message}` }, 500);
    }

    if (!actorProfile) {
      return jsonResp(
        req,
        { error: `Profil tidak ditemukan di public.profiles untuk user id ${userData.user.id}.` },
        403
      );
    }

    if (!actorProfile.status_aktif || !['SUPER_ADMIN', 'MANAJEMEN'].includes(actorProfile.role)) {
      return jsonResp(
        req,
        {
          error: `Akses ditolak untuk "${actorProfile.username}" (role: ${actorProfile.role}, aktif: ${String(actorProfile.status_aktif)}). Hanya SUPER_ADMIN / MANAJEMEN yang diizinkan.`,
        },
        403
      );
    }

    const body = await req.json();
    const action = String(body?.action || '');

    const listAll = async () => {
      const { data: profiles } = await adminClient
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: true });
      const { data: perms } = await adminClient.from('role_permissions').select('*');
      return { profiles: profiles || [], rolePermissions: perms || [] };
    };

    if (action === 'list') {
      return jsonResp(req, await listAll());
    }

    if (action === 'seed-all-units') {
      const defaultPassword = String(body?.defaultPassword || '');
      if (defaultPassword.length < 8) {
        return jsonResp(req, { error: 'Password awal minimal 8 karakter.' }, 400);
      }

      const { data: existingProfiles } = await adminClient.from('profiles').select('username');
      const existingSet = new Set((existingProfiles || []).map((p) => String(p.username).toLowerCase()));

      let createdCount = 0;
      let skippedCount = 0;
      const errors: string[] = [];

      for (const preset of ALL_UNIT_ACCOUNTS) {
        if (existingSet.has(preset.username)) {
          skippedCount += 1;
          continue;
        }
        const email = toAuthEmail(preset.username);
        const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
          email,
          password: defaultPassword,
          email_confirm: true,
        });
        if (createErr || !created?.user) {
          // If auth account already exists without profile, treat as skipped instead of aborting
          if (createErr?.message?.toLowerCase().includes('already')) {
            skippedCount += 1;
          } else {
            errors.push(`${preset.username}: ${createErr?.message || 'gagal dibuat'}`);
          }
          continue;
        }
        const { error: profErr } = await adminClient.from('profiles').insert({
          id: created.user.id,
          username: preset.username,
          nama_lengkap: preset.namaLengkap,
          jabatan: preset.jabatan,
          role: preset.role,
          unit_code: preset.unitCode,
          ranap_zone: preset.ranapZone ?? null,
          status_aktif: true,
        });
        if (profErr) {
          await adminClient.auth.admin.deleteUser(created.user.id);
          errors.push(`${preset.username}: ${profErr.message}`);
          continue;
        }
        createdCount += 1;
      }

      await adminClient.from('audit_logs').insert({
        action: 'INSERT',
        entity: 'profiles',
        entity_id: 'SEED_ALL_UNITS',
        unit_code: 'ALL',
        actor_id: actorProfile.id,
        actor_username: actorProfile.username,
        actor_name: actorProfile.nama_lengkap,
        actor_role: actorProfile.role,
        summary: `Membuat akun massal unit: ${createdCount} dibuat, ${skippedCount} dilewati${errors.length ? `, ${errors.length} gagal` : ''}`,
      });

      return jsonResp(req, {
        createdCount,
        skippedCount,
        errors,
        ...(await listAll()),
      });
    }

    if (action === 'create-or-update') {
      const rawEmail = String(body?.email || '').trim().toLowerCase();
      const rawUsername = String(body?.username || rawEmail.split('@')[0] || '');
      const username = sanitizeUsername(rawUsername);
      const authEmail = toAuthEmail(username, rawEmail);
      const namaLengkap = String(body?.namaLengkap || '').trim();
      const jabatan = String(body?.jabatan || 'Staf Unit').trim();
      const role = VALID_ROLES.includes(body?.role) ? body.role : 'STAF_UNIT';
      const requestedUnit = String(body?.unitCode || 'RAD');
      const safeUnit = VALID_UNITS.includes(requestedUnit as (typeof VALID_UNITS)[number]) ? requestedUnit : 'RAD';
      const unitCode = role === 'SUPER_ADMIN' || role === 'MANAJEMEN' ? 'ALL' : safeUnit;
      const rawZone = String(body?.ranapZone || '').trim().toUpperCase();
      const ranapZone =
        unitCode === 'RI' && role === 'STAF_UNIT' && VALID_RANAP_ZONES.includes(rawZone as (typeof VALID_RANAP_ZONES)[number])
          ? rawZone
          : null;
      const password = String(body?.password || '');

      if (!username || !namaLengkap) {
        return jsonResp(req, { error: 'Username (huruf/angka/titik/strip) dan Nama Lengkap wajib diisi.' }, 400);
      }

      const { data: existingProf } = await adminClient
        .from('profiles')
        .select('id')
        .eq('username', username)
        .maybeSingle();

      if (existingProf) {
        await adminClient
          .from('profiles')
          .update({ nama_lengkap: namaLengkap, jabatan, role, unit_code: unitCode, ranap_zone: ranapZone, status_aktif: true })
          .eq('id', existingProf.id);
        if (password.length >= 6) {
          await adminClient.auth.admin.updateUserById(existingProf.id, { password });
        }
      } else {
        if (!authEmail.includes('@')) {
          return jsonResp(req, { error: 'Username tidak valid untuk pembuatan akun.' }, 400);
        }
        if (password.length < 6) {
          return jsonResp(req, { error: 'Password awal minimal 6 karakter.' }, 400);
        }
        const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
          email: authEmail,
          password,
          email_confirm: true,
        });
        if (createErr || !created?.user) {
          return jsonResp(req, { error: createErr?.message || 'Gagal membuat akun di Supabase Auth.' }, 400);
        }
        const { error: profErr } = await adminClient.from('profiles').insert({
          id: created.user.id,
          username,
          nama_lengkap: namaLengkap,
          jabatan,
          role,
          unit_code: unitCode,
          ranap_zone: ranapZone,
          status_aktif: true,
        });
        if (profErr) {
          await adminClient.auth.admin.deleteUser(created.user.id);
          return jsonResp(req, { error: profErr.message }, 400);
        }
      }

      await adminClient.from('audit_logs').insert({
        action: existingProf ? 'UPDATE' : 'INSERT',
        entity: 'profiles',
        entity_id: username,
        unit_code: unitCode,
        actor_id: actorProfile.id,
        actor_username: actorProfile.username,
        actor_name: actorProfile.nama_lengkap,
        actor_role: actorProfile.role,
        summary: `${existingProf ? 'Memperbarui' : 'Membuat'} akun petugas ${username} (${role})`,
      });

      return jsonResp(req, await listAll());
    }

    if (action === 'reset-password') {
      const username = String(body?.username || '').trim().toLowerCase();
      const newPassword = String(body?.newPassword || '');
      if (newPassword.length < 6) {
        return jsonResp(req, { error: 'Password baru minimal 6 karakter.' }, 400);
      }
      const { data: target } = await adminClient
        .from('profiles')
        .select('id, username, unit_code')
        .eq('username', username)
        .single();
      if (!target) {
        return jsonResp(req, { error: 'Akun petugas tidak ditemukan.' }, 404);
      }
      const { error: updErr } = await adminClient.auth.admin.updateUserById(target.id, { password: newPassword });
      if (updErr) {
        return jsonResp(req, { error: updErr.message }, 400);
      }
      await adminClient.from('audit_logs').insert({
        action: 'UPDATE',
        entity: 'profiles',
        entity_id: target.username,
        unit_code: target.unit_code,
        actor_id: actorProfile.id,
        actor_username: actorProfile.username,
        actor_name: actorProfile.nama_lengkap,
        actor_role: actorProfile.role,
        summary: `Mereset password akun ${target.username}`,
      });
      return jsonResp(req, { ok: true, message: `Password untuk ${target.username} berhasil diperbarui.` });
    }

    if (action === 'delete') {
      const username = String(body?.username || '').trim().toLowerCase();
      const { data: target } = await adminClient
        .from('profiles')
        .select('id, username, role, unit_code')
        .eq('username', username)
        .single();
      if (!target) return jsonResp(req, { error: 'Akun tidak ditemukan.' }, 404);
      if (target.id === actorProfile.id) {
        return jsonResp(req, { error: 'Tidak dapat menghapus akun yang sedang Anda gunakan.' }, 400);
      }
      const { error: delErr } = await adminClient.auth.admin.deleteUser(target.id);
      if (delErr) return jsonResp(req, { error: delErr.message }, 400);
      await adminClient.from('audit_logs').insert({
        action: 'DELETE',
        entity: 'profiles',
        entity_id: target.username,
        unit_code: target.unit_code,
        actor_id: actorProfile.id,
        actor_username: actorProfile.username,
        actor_name: actorProfile.nama_lengkap,
        actor_role: actorProfile.role,
        summary: `Menghapus akun petugas ${target.username}`,
      });
      return jsonResp(req, await listAll());
    }

    return jsonResp(req, { error: `Action "${action}" tidak dikenali.` }, 400);
  } catch (err) {
    const message = err instanceof Error ? err.message : 'Gagal memproses manajemen user.';
    return jsonResp(req, { error: message }, 500);
  }
});
