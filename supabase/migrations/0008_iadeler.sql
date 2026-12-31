-- İadeler: siparişle sipariş numarası ve barkoddan eşleşir (K-63). Müşteri adı ve notu tutulmaz.
alter table public.siparisler add column siparis_no text;

create table public.iadeler (
  siparis_no text not null,
  barkod text not null,
  iade_tarihi date not null,
  siparis_tarihi date not null,
  sebep text not null,
  durum text not null,
  urun text not null,
  adet integer not null check (adet > 0),
  -- Dönüş kargosu, KDV dahil. Henüz faturalanmadıysa boştur.
  kargo numeric(12, 2),
  primary key (siparis_no, barkod, iade_tarihi)
);
create index iadeler_siparis_tarihi on public.iadeler (siparis_tarihi);
alter table public.iadeler enable row level security;
revoke all on public.iadeler from anon, authenticated;
grant select, insert, update, delete on public.iadeler to authenticated;
create policy "Giriş yapan yönetir" on public.iadeler for all to authenticated using (true) with check (true);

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
    'reklamlar', (select coalesce(jsonb_agg(to_jsonb(x) order by x.zaman, x.id), '[]') from public.reklamlar x),
    'iadeler', (select coalesce(jsonb_agg(to_jsonb(x) order by x.iade_tarihi, x.siparis_no, x.barkod), '[]') from public.iadeler x)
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
  foreach t in array array['promosyonlar', 'siparisler', 'reklamlar', 'iadeler'] loop
    if jsonb_typeof(yedek -> t) = 'array' then
      execute format('delete from public.%I where true', t);
      execute format('insert into public.%I select * from jsonb_populate_recordset(null::public.%I, $1)', t, t)
      using yedek -> t;
    end if;
  end loop;
end $$;
