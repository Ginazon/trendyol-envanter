-- Kârlılık: sipariş satırları ve reklam kayıtları (K-62). Müşteri bilgisi tutulmaz.
create table public.siparisler (
  paket text not null,
  barkod text not null,
  tarih date not null,
  durum text not null,
  urun text not null,
  adet integer not null check (adet > 0),
  tutar numeric(12, 2) not null,
  indirim numeric(12, 2) not null default 0,
  komisyon numeric(5, 2) not null,
  -- Bu satıra düşen faturalanan kargo, KDV dahil. Kargo henüz faturalanmadıysa boştur.
  kargo numeric(12, 2),
  primary key (paket, barkod)
);
create index siparisler_tarih on public.siparisler (tarih);

create table public.reklamlar (
  id uuid primary key default gen_random_uuid(),
  tur text not null check (tur in ('magaza', 'urun', 'influencer')),
  ad text not null,
  baslangic date not null,
  bitis date check (bitis >= baslangic),
  butce numeric(12, 2),
  aciklama text not null default '',
  rapor jsonb,
  rapor_zamani timestamptz,
  zaman timestamptz not null default now()
);

do $$
declare t text;
begin
  foreach t in array array['siparisler', 'reklamlar'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy "Giriş yapan yönetir" on public.%I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;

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
    'promosyonlar', (select coalesce(jsonb_agg(to_jsonb(x) order by x.zaman, x.id), '[]') from public.promosyonlar x),
    'siparisler', (select coalesce(jsonb_agg(to_jsonb(x) order by x.tarih, x.paket, x.barkod), '[]') from public.siparisler x),
    'reklamlar', (select coalesce(jsonb_agg(to_jsonb(x) order by x.zaman, x.id), '[]') from public.reklamlar x)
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
  -- Bu tablolardan önce alınmış yedekte kayıtlar silinmez.
  foreach t in array array['promosyonlar', 'siparisler', 'reklamlar'] loop
    if jsonb_typeof(yedek -> t) = 'array' then
      execute format('delete from public.%I where true', t);
      execute format('insert into public.%I select * from jsonb_populate_recordset(null::public.%I, $1)', t, t)
      using yedek -> t;
    end if;
  end loop;
end $$;
