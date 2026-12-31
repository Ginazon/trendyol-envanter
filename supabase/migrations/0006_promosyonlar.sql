-- Kampanya, kupon ve teklif kayıtları: karar, tarih, indirim ve kapsam (K-57).
-- Ürünler barkod metniyle durur: ürün silinse de kayıt geçmişte kalır.
create table public.promosyonlar (
  id uuid primary key default gen_random_uuid(),
  tur text not null check (tur in ('kampanya', 'kupon', 'teklif')),
  ad text not null,
  trendyol_id text,
  karar text not null default 'bekliyor' check (karar in ('bekliyor', 'katildi', 'katilmadi')),
  baslangic date not null,
  bitis date not null check (bitis >= baslangic),
  katman jsonb,
  ayrinti jsonb not null default '{}',
  urunler jsonb not null default '[]',
  zaman timestamptz not null default now()
);
alter table public.promosyonlar enable row level security;
revoke all on public.promosyonlar from anon, authenticated;
grant select, insert, update, delete on public.promosyonlar to authenticated;
create policy "Giriş yapan yönetir" on public.promosyonlar for all to authenticated using (true) with check (true);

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
    'fiyat_gecmisi', (select coalesce(jsonb_agg(to_jsonb(x) order by x.barkod, x.zaman), '[]') from public.fiyat_gecmisi x),
    'promosyonlar', (select coalesce(jsonb_agg(to_jsonb(x) order by x.zaman, x.id), '[]') from public.promosyonlar x)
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

  -- Varyantlar yazılırken tetikleyici kayıt açar; yedekte geçmiş varsa onun yerine o konur.
  if jsonb_typeof(yedek -> 'fiyat_gecmisi') = 'array' then
    delete from public.fiyat_gecmisi where true;
    insert into public.fiyat_gecmisi select * from jsonb_populate_recordset(null::public.fiyat_gecmisi, yedek -> 'fiyat_gecmisi');
  end if;
  -- Bu tablodan önce alınmış yedekte kayıtlar silinmez.
  if jsonb_typeof(yedek -> 'promosyonlar') = 'array' then
    delete from public.promosyonlar where true;
    insert into public.promosyonlar select * from jsonb_populate_recordset(null::public.promosyonlar, yedek -> 'promosyonlar');
  end if;
end $$;
