-- Dikey tasarımlar (K-49). Ölçü, maliyet ve fiyat ortaktır; dikeyde yükseklik ve en yer değiştirir.
-- Boş değer yatay demektir: bu sütun olmadan alınmış yedekler de geri yüklenebilsin.
alter table public.tasarimlar add column dikey boolean default false;
