-- Supabase ücretsiz planda kullanılmayan projeyi duraklatır (K-22).
-- Vercel'in günlük görevi uyandir() fonksiyonunu çağırır; son çalışma zamanı ana sayfada görünür.

create table public.uyandirma (
  id smallint primary key default 1 check (id = 1),
  son_calisma timestamptz not null
);

alter table public.uyandirma enable row level security;

revoke all on public.uyandirma from anon, authenticated;
grant select on public.uyandirma to authenticated;

create policy "Giriş yapan okur" on public.uyandirma
  for select to authenticated using (true);

-- Yalnızca tek satırdaki zamanı günceller; veri okutmaz, parametre almaz.
create function public.uyandir() returns void
language sql security definer set search_path = ''
as $$
  insert into public.uyandirma (id, son_calisma) values (1, now())
  on conflict (id) do update set son_calisma = excluded.son_calisma;
$$;

revoke all on function public.uyandir() from public;
grant execute on function public.uyandir() to anon, authenticated;
