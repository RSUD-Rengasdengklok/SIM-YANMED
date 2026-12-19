-- Jalankan SQL ini sekali di Supabase SQL Editor agar akun Kepala Unit & Staf Unit
-- dapat mengedit Nama Lengkap, Jabatan, dan NIP/STR milik sendiri
-- sementara username, role, unit_code, dan status_aktif tetap terkunci.

drop policy if exists "profiles_self_update" on public.profiles;
create policy "profiles_self_update" on public.profiles for update to authenticated
  using (id = auth.uid()) with check (id = auth.uid());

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
       or new.username is distinct from old.username
       or new.status_aktif is distinct from old.status_aktif then
      raise exception 'Hanya Super Admin / Manajemen yang dapat mengubah username, role, unit, atau status aktif.';
    end if;
  end if;
  return new;
end;
$$;

drop trigger if exists trg_guard_profile_privileged_columns on public.profiles;
create trigger trg_guard_profile_privileged_columns
  before update on public.profiles
  for each row execute function public.guard_profile_privileged_columns();
