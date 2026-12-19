import { createClient } from 'https://esm.sh/@supabase/supabase-js@2.49.1';

const ALLOWED_ORIGINS = [
  'https://rsud-rengasdengklok.github.io',
  'http://localhost:3000',
  'http://localhost:5173',
];

function corsHeaders(req: Request): Record<string, string> {
  const origin = req.headers.get('origin') || '';
  const allowOrigin = ALLOWED_ORIGINS.includes(origin) ? origin : '*';
  return {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': 'authorization, x-client-info, apikey, content-type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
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
    const supabaseUrl = Deno.env.get('SUPABASE_URL')!;
    const anonKey = Deno.env.get('SUPABASE_ANON_KEY')!;
    const serviceRoleKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!;
    const authHeader = req.headers.get('Authorization') || '';

    if (!authHeader.startsWith('Bearer ')) {
      return jsonResp(req, { error: 'Autentikasi diperlukan.' }, 401);
    }

    const userClient = createClient(supabaseUrl, anonKey, {
      global: { headers: { Authorization: authHeader } },
    });
    const { data: userData, error: authErr } = await userClient.auth.getUser();
    if (authErr || !userData?.user) {
      return jsonResp(req, { error: 'Token sesi tidak valid.' }, 401);
    }

    const adminClient = createClient(supabaseUrl, serviceRoleKey);
    const { data: actorProfile } = await adminClient
      .from('profiles')
      .select('id, username, nama_lengkap, role, status_aktif')
      .eq('id', userData.user.id)
      .single();

    if (!actorProfile || !actorProfile.status_aktif || !['SUPER_ADMIN', 'MANAJEMEN'].includes(actorProfile.role)) {
      return jsonResp(req, { error: 'Akses ditolak: hanya Super Admin / Manajemen yang dapat mengelola akun.' }, 403);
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

    if (action === 'create-or-update') {
      const email = String(body?.email || '').trim().toLowerCase();
      const username = String(body?.username || email.split('@')[0] || '').trim().toLowerCase();
      const namaLengkap = String(body?.namaLengkap || '').trim();
      const jabatan = String(body?.jabatan || 'Staf Unit').trim();
      const role = ['SUPER_ADMIN', 'MANAJEMEN', 'KEPALA_UNIT', 'STAF_UNIT'].includes(body?.role)
        ? body.role
        : 'STAF_UNIT';
      const unitCode = role === 'SUPER_ADMIN' || role === 'MANAJEMEN' ? 'ALL' : String(body?.unitCode || 'RAD');
      const password = String(body?.password || '');

      if (!username || !namaLengkap) {
        return jsonResp(req, { error: 'Username/Email dan Nama Lengkap wajib diisi.' }, 400);
      }

      const { data: existingProf } = await adminClient
        .from('profiles')
        .select('id')
        .eq('username', username)
        .maybeSingle();

      if (existingProf) {
        await adminClient
          .from('profiles')
          .update({ nama_lengkap: namaLengkap, jabatan, role, unit_code: unitCode, status_aktif: true })
          .eq('id', existingProf.id);
        if (password.length >= 6) {
          await adminClient.auth.admin.updateUserById(existingProf.id, { password });
        }
      } else {
        if (!email.includes('@')) {
          return jsonResp(req, { error: 'Masukkan alamat email yang valid untuk akun Supabase Auth baru.' }, 400);
        }
        if (password.length < 6) {
          return jsonResp(req, { error: 'Password awal minimal 6 karakter.' }, 400);
        }
        const { data: created, error: createErr } = await adminClient.auth.admin.createUser({
          email,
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
