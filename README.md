# SIM-YANMED & Penunjang — RSUD Rengasdengklok

Platform utilitas terintegrasi untuk **15 unit Pelayanan Medis dan Penunjang Medis** RSUD Rengasdengklok yang mendukung **GitHub Pages + Supabase (`UtiYanmed`)** (Auth Email & Password, PostgreSQL + RLS, Realtime, Edge Functions) sekaligus **Mode Demo lokal** saat variabel Supabase belum diisi.

---

## Panduan Menghubungkan ke Supabase (`UtiYanmed`) & GitHub Pages

### 1. Jalankan Skema Database & Seed Data di Supabase
1. Buka dashboard Supabase project **UtiYanmed** (`https://kafspkflovaygtjjezpa.supabase.co`).
2. Masuk ke **SQL Editor** (`>_` di sidebar kiri) → **New query**.
3. Tempel seluruh isi **`supabase_schema.sql`** → klik **Run**.
4. Buat query baru lagi, tempel seluruh isi **`supabase_seed.sql`** → klik **Run** (mengisi 9 dokter DPJP, 49 petugas, 59 modalitas, **264 katalog tindakan termasuk 146 pemeriksaan Radiologi**, dan target mutu SLA — tanpa data pasien).

### 2. Buat Akun `SUPER_ADMIN` Pertama
1. Di Supabase, buka **Authentication → Users → Add user → Create new user**.
2. Masukkan email (mis. `yanmedrsudrengasdengklok@gmail.com`) dan password kuat, centang **Auto Confirm User**.
3. Kembali ke **SQL Editor**, jalankan:
```sql
insert into public.profiles (id, username, nama_lengkap, jabatan, role, unit_code, status_aktif)
select id, split_part(email, '@', 1), 'Super Admin RSUD', 'Administrator SIM-YANMED', 'SUPER_ADMIN', 'ALL', true
from auth.users
where email = 'yanmedrsudrengasdengklok@gmail.com'
on conflict (id) do update set role = 'SUPER_ADMIN', unit_code = 'ALL', status_aktif = true;
```

### 3. Deploy 2 Supabase Edge Functions (Agar Kunci AI & Admin Aman)
Pasang Supabase CLI di komputer Anda (atau melalui terminal):
```bash
npx supabase login
npx supabase link --project-ref kafspkflovaygtjjezpa
npx supabase secrets set GEMINI_API_KEY="ISI_GEMINI_API_KEY_ANDA"
npx supabase functions deploy ai-assistant
npx supabase functions deploy admin-users
```
> **Penting:** Jangan pernah menaruh `GEMINI_API_KEY` atau `SUPABASE_SERVICE_ROLE_KEY` di GitHub / file frontend.

### 4. Hubungkan GitHub Pages (`RSUD-Rengasdengklok/SIM-YANMED`)
1. Di Supabase **Project Settings → API Keys**, salin:
   - **Project URL** (`https://kafspkflovaygtjjezpa.supabase.co`)
   - **`anon` / `publishable` key**
2. Di GitHub repo **`RSUD-Rengasdengklok/SIM-YANMED`**:
   - Buka **Settings → Secrets and variables → Actions → New repository secret**.
   - Tambahkan 2 secret:
     - `VITE_SUPABASE_URL` = `https://kafspkflovaygtjjezpa.supabase.co`
     - `VITE_SUPABASE_ANON_KEY` = *(anon/publishable key)*
3. Buka **Settings → Pages → Build and deployment → Source**, pilih **GitHub Actions**.
4. Setiap push ke branch `main`, workflow `.github/workflows/deploy-pages.yml` otomatis membangun dan menayangkan website di:
   **`https://rsud-rengasdengklok.github.io/SIM-YANMED/`**

---

## Menjalankan Lokal (Mode Demo / Development)
```bash
npm install
npm run dev
```
Tanpa `VITE_SUPABASE_URL` / `VITE_SUPABASE_ANON_KEY`, aplikasi berjalan otomatis dalam **Mode Demo Terpadu** menggunakan data lokal `.data/rsud-state.json` (otomatis diabaikan oleh `.gitignore`).
