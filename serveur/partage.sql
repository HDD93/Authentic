-- Partage des setlists avec l'équipe (à exécuter une fois dans Supabase > SQL Editor)
create table if not exists public.partages (
  code text primary key check (code ~ '^[A-Z2-9]{8}$'),
  user_id uuid not null default auth.uid() references auth.users(id) on delete cascade,
  data jsonb not null check (octet_length(data::text) < 500000),
  updated_at timestamptz not null default now()
);
alter table public.partages enable row level security;

-- chacun ne voit et ne modifie que ses propres partages
drop policy if exists "mes partages" on public.partages;
create policy "mes partages" on public.partages for all to authenticated
  using (user_id = auth.uid()) with check (user_id = auth.uid());

-- avec le code, un membre connecté peut lire la setlist (sans voir la liste des autres)
create or replace function public.lire_partage(c text) returns jsonb
language sql security definer set search_path = public as
$$ select data from partages where code = upper(c) $$;
grant select, insert, update, delete on public.partages to authenticated;
revoke execute on function public.lire_partage(text) from public, anon;
grant execute on function public.lire_partage(text) to authenticated;

notify pgrst, 'reload schema';
