-- Aşama 2a: mockup için oda sahneleri (K-34).

create table public.sahneler (
  id uuid primary key default gen_random_uuid(),
  oda text not null,
  dosya text not null unique,
  -- Tablonun merkezi, görselin eni ve boyuna oranla (0-1).
  merkez_x numeric(5, 4) not null default 0.5 check (merkez_x between 0 and 1),
  merkez_y numeric(5, 4) not null default 0.32 check (merkez_y between 0 and 1),
  -- Görselin enine sığan duvarın gerçek genişliği; ölçek buradan gelir.
  duvar_cm numeric(6, 1) not null default 300 check (duvar_cm between 50 and 1000),
  onayli boolean not null default false,
  olusturma timestamptz not null default now()
);

alter table public.sahneler enable row level security;
revoke all on public.sahneler from anon, authenticated;
grant select, insert, update, delete on public.sahneler to authenticated;
create policy "Giriş yapan yönetir" on public.sahneler for all to authenticated using (true) with check (true);

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('sahneler', 'sahneler', false, 10485760, array['image/jpeg']);

create policy "Sahneleri giriş yapan okur" on storage.objects
  for select to authenticated using (bucket_id = 'sahneler');
create policy "Sahneleri giriş yapan ekler" on storage.objects
  for insert to authenticated with check (bucket_id = 'sahneler');
create policy "Sahneleri giriş yapan siler" on storage.objects
  for delete to authenticated using (bucket_id = 'sahneler');

-- Yedeğe sahne bilgileri eklenir; sahne görselleri depoda kalır, yedek dosyasına girmez.
create or replace function public.yedek_al() returns jsonb
language sql stable security invoker set search_path = ''
as $$
  select jsonb_build_object(
    'surum', 1,
    'zaman', now(),
    'seriler', (select coalesce(jsonb_agg(to_jsonb(x) order by x.sira, x.ad), '[]') from public.seriler x),
    'olculer', (select coalesce(jsonb_agg(to_jsonb(x) order by x.id), '[]') from public.olculer x),
    'tasarimlar', (select coalesce(jsonb_agg(to_jsonb(x) order by x.model_kodu), '[]') from public.tasarimlar x),
    'varyantlar', (select coalesce(jsonb_agg(to_jsonb(x) order by x.barkod), '[]') from public.varyantlar x),
    'ayarlar', (select coalesce(jsonb_agg(to_jsonb(x) order by x.anahtar), '[]') from public.ayarlar x),
    'sabit_bilgiler', (select coalesce(jsonb_agg(to_jsonb(x) order by x.sira, x.anahtar), '[]') from public.sabit_bilgiler x),
    'kargo_tarifesi', (select coalesce(jsonb_agg(to_jsonb(x) order by x.firma, x.desi), '[]') from public.kargo_tarifesi x),
    'dosya_gecmisi', (select coalesce(jsonb_agg(to_jsonb(x) order by x.zaman, x.id), '[]') from public.dosya_gecmisi x),
    'sahneler', (select coalesce(jsonb_agg(to_jsonb(x) order by x.olusturma, x.id), '[]') from public.sahneler x)
  );
$$;

create or replace function public.yedek_geri_yukle(yedek jsonb) returns void
language plpgsql security invoker set search_path = ''
as $$
declare t text;
begin
  if yedek ->> 'surum' is distinct from '1' then
    raise exception 'Bu dosya geçerli bir yedek değil.';
  end if;
  foreach t in array array['seriler', 'olculer', 'tasarimlar', 'varyantlar', 'ayarlar',
                           'sabit_bilgiler', 'kargo_tarifesi', 'dosya_gecmisi'] loop
    if jsonb_typeof(yedek -> t) is distinct from 'array' then
      raise exception 'Yedekte % tablosu yok.', t;
    end if;
  end loop;

  delete from public.varyantlar where true;
  delete from public.tasarimlar where true;
  delete from public.olculer where true;
  delete from public.seriler where true;
  delete from public.ayarlar where true;
  delete from public.sabit_bilgiler where true;
  delete from public.kargo_tarifesi where true;
  delete from public.dosya_gecmisi where true;

  foreach t in array array['seriler', 'olculer', 'tasarimlar', 'varyantlar', 'ayarlar',
                           'sabit_bilgiler', 'kargo_tarifesi', 'dosya_gecmisi'] loop
    execute format('insert into public.%I select * from jsonb_populate_recordset(null::public.%I, $1)', t, t)
    using yedek -> t;
  end loop;

  -- Sahnelerden önce alınmış yedeklerde bu bölüm yoktur; o zaman sahnelere dokunulmaz.
  if jsonb_typeof(yedek -> 'sahneler') = 'array' then
    delete from public.sahneler where true;
    insert into public.sahneler select * from jsonb_populate_recordset(null::public.sahneler, yedek -> 'sahneler');
  end if;
end $$;
