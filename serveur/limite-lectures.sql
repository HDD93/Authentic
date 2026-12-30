-- Maximum de lectures d'images par personne et par jour (à exécuter une fois dans Supabase > SQL Editor)
create table public.lectures (
  user_id uuid not null,
  jour date not null default current_date,
  n int not null default 0,
  primary key (user_id, jour)
);
alter table public.lectures enable row level security;

create function public.compter_lecture() returns boolean
language plpgsql security definer set search_path = public as
$$
declare total int;
begin
  if auth.uid() is null then return false; end if;
  insert into lectures (user_id, n) values (auth.uid(), 1)
    on conflict (user_id, jour) do update set n = lectures.n + 1
    returning n into total;
  return total <= 30;  -- maximum par jour
end
$$;
revoke execute on function public.compter_lecture() from public, anon;
grant execute on function public.compter_lecture() to authenticated;
