-- Aşama 1: envanter tabloları, içe aktarma, yedek alma ve geri yükleme.
-- Depo herkese açık (K-32): bu dosyaya maliyet, fiyat, adres veya KEP yazılmaz.

create table public.seriler (
  id uuid primary key default gen_random_uuid(),
  ad text not null unique,
  sira smallint not null default 0
);

create table public.olculer (
  id uuid primary key default gen_random_uuid(),
  seri_id uuid not null references public.seriler (id),
  yukseklik smallint not null check (yukseklik > 0),
  en smallint not null check (en > 0),
  maliyet numeric(10, 2) check (maliyet >= 0),
  fiyat numeric(10, 2) check (fiyat >= 0),
  unique (yukseklik, en)
);

create table public.tasarimlar (
  id uuid primary key default gen_random_uuid(),
  model_kodu text not null unique,
  ad text not null,
  seri_id uuid references public.seriler (id),
  durum text not null check (durum in ('taslak', 'yayinda', 'yeniden_listelenecek', 'beklemede')),
  marka text,
  kategori text,
  tema text,
  renk text,
  baslik text,
  aciklama text,
  gorseller text[] not null default '{}',
  olusturma timestamptz not null default now()
);

create table public.varyantlar (
  id uuid primary key default gen_random_uuid(),
  tasarim_id uuid not null references public.tasarimlar (id),
  olcu_id uuid references public.olculer (id),
  barkod text not null unique,
  stok_kodu text,
  boyut text,
  -- Boşsa fiyat ölçüden gelir (K-21).
  istisna_fiyat numeric(10, 2) check (istisna_fiyat >= 0),
  -- Trendyol'dan son indirilen durum.
  trendyol_fiyat numeric(10, 2),
  trendyol_stok integer,
  trendyol_komisyon numeric(5, 2),
  trendyol_link text,
  -- İki Trendyol dosyasındaki satırın tamamı, olduğu gibi.
  kaynak jsonb not null default '{}',
  guncelleme timestamptz not null default now()
);
create index on public.varyantlar (tasarim_id);
create index on public.varyantlar (olcu_id);

create table public.ayarlar (
  anahtar text primary key,
  deger jsonb not null
);

create table public.sabit_bilgiler (
  anahtar text primary key,
  etiket text not null,
  deger text not null default '',
  sira smallint not null default 0
);

create table public.kargo_tarifesi (
  firma text not null check (firma in ('TEX', 'Aras')),
  desi smallint not null check (desi >= 0),
  ucret numeric(10, 2) not null check (ucret >= 0),
  gecerlilik date not null,
  primary key (firma, desi)
);

create table public.dosya_gecmisi (
  id uuid primary key default gen_random_uuid(),
  tur text not null,
  dosya_adi text not null,
  satir_sayisi integer not null,
  ozet jsonb not null default '{}',
  zaman timestamptz not null default now()
);

-- Yalnızca giriş yapan kullanıcı erişir; yeni kayıt Supabase ayarında kapalıdır (K-06).
do $$
declare t text;
begin
  foreach t in array array['seriler', 'olculer', 'tasarimlar', 'varyantlar', 'ayarlar',
                           'sabit_bilgiler', 'kargo_tarifesi', 'dosya_gecmisi'] loop
    execute format('alter table public.%I enable row level security', t);
    execute format('revoke all on public.%I from anon, authenticated', t);
    execute format('grant select, insert, update, delete on public.%I to authenticated', t);
    execute format('create policy "Giriş yapan yönetir" on public.%I for all to authenticated using (true) with check (true)', t);
  end loop;
end $$;

-- Trendyol dosyalarından gelen satırları tek işlemde yazar: ya hepsi girer ya hiçbiri.
-- Var olan barkodda yalnızca Trendyol'dan gelen alanlar yenilenir; sizin verileriniz değişmez.
create function public.ice_aktar(satirlar jsonb, dosya_adi text) returns jsonb
language plpgsql security invoker set search_path = ''
as $$
declare
  yeni_tasarim integer;
  yeni_varyant integer;
  toplam integer := jsonb_array_length(satirlar);
  sonuc jsonb;
begin
  with s as (
    select distinct on (r ->> 'model_kodu') r
    from jsonb_array_elements(satirlar) with ordinality as x (r, n)
    order by r ->> 'model_kodu', n
  )
  insert into public.tasarimlar
    (model_kodu, ad, seri_id, durum, marka, kategori, renk, baslik, aciklama, gorseller)
  select r ->> 'model_kodu', r ->> 'baslik', o.seri_id,
         case when (r ->> 'kanvas')::boolean then 'yeniden_listelenecek' else 'beklemede' end,
         r ->> 'marka', r ->> 'kategori', r ->> 'renk', r ->> 'baslik', r ->> 'aciklama',
         array(select jsonb_array_elements_text(r -> 'gorseller'))
  from s
  left join public.olculer o
    on (r ->> 'kanvas')::boolean
   and o.yukseklik = (r ->> 'yukseklik')::smallint and o.en = (r ->> 'en')::smallint
  on conflict (model_kodu) do nothing;
  get diagnostics yeni_tasarim = row_count;

  select count(*) into yeni_varyant
  from jsonb_array_elements(satirlar) r
  where not exists (select 1 from public.varyantlar v where v.barkod = r ->> 'barkod');

  insert into public.varyantlar
    (tasarim_id, olcu_id, barkod, stok_kodu, boyut, istisna_fiyat,
     trendyol_fiyat, trendyol_stok, trendyol_komisyon, trendyol_link, kaynak)
  select t.id, o.id, r ->> 'barkod', r ->> 'stok_kodu', r ->> 'boyut',
         case when o.id is not null and o.fiyat is distinct from (r ->> 'fiyat')::numeric
              then (r ->> 'fiyat')::numeric end,
         (r ->> 'fiyat')::numeric, (r ->> 'stok')::integer, (r ->> 'komisyon')::numeric,
         r ->> 'link', r -> 'kaynak'
  from jsonb_array_elements(satirlar) r
  join public.tasarimlar t on t.model_kodu = r ->> 'model_kodu'
  left join public.olculer o
    on (r ->> 'kanvas')::boolean
   and o.yukseklik = (r ->> 'yukseklik')::smallint and o.en = (r ->> 'en')::smallint
  on conflict (barkod) do update set
    trendyol_fiyat = excluded.trendyol_fiyat,
    trendyol_stok = excluded.trendyol_stok,
    trendyol_komisyon = excluded.trendyol_komisyon,
    trendyol_link = excluded.trendyol_link,
    kaynak = excluded.kaynak,
    guncelleme = now();

  sonuc := jsonb_build_object('toplam', toplam, 'yeni_tasarim', yeni_tasarim,
                              'yeni_varyant', yeni_varyant, 'yenilenen', toplam - yeni_varyant);
  insert into public.dosya_gecmisi (tur, dosya_adi, satir_sayisi, ozet)
  values ('ice_aktarma', dosya_adi, toplam, sonuc);
  return sonuc;
end $$;

-- Bütün tablolar tek belge olarak.
create function public.yedek_al() returns jsonb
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
    'dosya_gecmisi', (select coalesce(jsonb_agg(to_jsonb(x) order by x.zaman, x.id), '[]') from public.dosya_gecmisi x)
  );
$$;

-- Bütün verilerin yerine yedektekini koyar. Hata olursa hiçbir şey değişmez.
create function public.yedek_geri_yukle(yedek jsonb) returns void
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
end $$;

revoke all on function public.ice_aktar(jsonb, text), public.yedek_al(), public.yedek_geri_yukle(jsonb) from public, anon;
grant execute on function public.ice_aktar(jsonb, text), public.yedek_al(), public.yedek_geri_yukle(jsonb) to authenticated;
