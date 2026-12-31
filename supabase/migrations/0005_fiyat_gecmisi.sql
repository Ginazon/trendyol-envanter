-- Trendyol'da görülen fiyatların geçmişi (K-56). İçe aktarmada fiyat değiştikçe satır eklenir.
-- Barkod metin olarak durur: ürün silinse de geçmiş fiyat kanıt olarak kalır.
create table public.fiyat_gecmisi (
  barkod text not null,
  fiyat numeric(10, 2) not null,
  zaman timestamptz not null default now(),
  primary key (barkod, zaman)
);
alter table public.fiyat_gecmisi enable row level security;
revoke all on public.fiyat_gecmisi from anon, authenticated;
grant select, insert, update, delete on public.fiyat_gecmisi to authenticated;
create policy "Giriş yapan yönetir" on public.fiyat_gecmisi for all to authenticated using (true) with check (true);

-- Müşterinin gördüğü fiyat kampanyada satış fiyatından düşük olabilir; düşük olan yazılır.
create function public.gorulen_fiyat(v public.varyantlar) returns numeric
language sql immutable set search_path = ''
as $$
  select least(v.trendyol_fiyat, (v.kaynak -> 'stok_fiyat' ->> 'Müşterinin Gördüğü Fiyat (KDV Dahil)')::numeric)
$$;

create function public.fiyat_gecmisine_yaz() returns trigger
language plpgsql security invoker set search_path = ''
as $$
declare
  yeni numeric := public.gorulen_fiyat(new);
  son numeric;
begin
  select g.fiyat into son from public.fiyat_gecmisi g where g.barkod = new.barkod order by g.zaman desc limit 1;
  if yeni is not null and yeni is distinct from son then
    insert into public.fiyat_gecmisi (barkod, fiyat) values (new.barkod, yeni)
    on conflict (barkod, zaman) do update set fiyat = least(public.fiyat_gecmisi.fiyat, excluded.fiyat);
  end if;
  return null;
end $$;
create trigger fiyat_gecmisi after insert or update of trendyol_fiyat, kaynak on public.varyantlar
  for each row execute function public.fiyat_gecmisine_yaz();

-- Başlangıç: bugüne kadar son görülen fiyatlar, görüldükleri tarihle.
insert into public.fiyat_gecmisi (barkod, fiyat, zaman)
select v.barkod, public.gorulen_fiyat(v), v.guncelleme from public.varyantlar v where public.gorulen_fiyat(v) is not null;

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
    'fiyat_gecmisi', (select coalesce(jsonb_agg(to_jsonb(x) order by x.barkod, x.zaman), '[]') from public.fiyat_gecmisi x)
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
end $$;

revoke all on function public.gorulen_fiyat(public.varyantlar), public.fiyat_gecmisine_yaz() from public, anon;
grant execute on function public.gorulen_fiyat(public.varyantlar), public.fiyat_gecmisine_yaz() to authenticated;
