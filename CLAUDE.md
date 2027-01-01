# Proje kuralları

Woodretro'nun Trendyol kanvas tablo ürünleri için envanter, fiyat ve kampanya kontrol uygulaması. Kullanıcı Türkçe konuşur; arayüz ve yazışmalar Türkçe.

## Her oturumda

1. Önce [YOL_HARITASI.md](YOL_HARITASI.md) ve [KARARLAR.md](KARARLAR.md) dosyalarını oku.
2. Yalnızca şu anki aşamanın kapsamındaki işi yap. Kapsam dışı bir istek gelirse bunu söyle ve "Sonra" listesine eklemeyi öner.
3. Bir aşamanın bitti ölçütü sağlanmadan sonraki aşamaya geçme.
4. Kapsam veya karar değişirse önce bu iki dosyayı güncelle.

## Değişmez kurallar

- Trendyol API, muhasebe ve sipariş takibi yok; baskı dosyaları sistemde saklanmaz (KARARLAR.md: K-02, K-26). Sipariş raporu yalnızca kârlılık için okunur; müşteri bilgisi tarayıcıdan çıkmaz, saklanmaz (K-62).
- Oda ve detay görsellerini Gemini, tablo resmini görerek üretir; kullanıcı her görseli kontrol eder. Ölçü rehberinde desen orijinal dosyadan, gerçek ölçekte yerleştirilir (K-36); istenirse aydınlatılır (K-68). Ana görsel salondur (K-38). Telifli eser ve tarz kullanılmaz (K-28).
- Yayındaki barkodlar değiştirilmez (K-05).
- Fiyat ve kâr hesabı tek bir fonksiyonda yapılır ve testlerle korunur; arayüzde ayrıca hesap yazılmaz (K-08).
- Yapay zekânın ürettiği metin kullanıcı onayı olmadan kaydedilmez (K-11, K-58).
- Anahtarlar (Supabase servis anahtarı, Gemini API anahtarı) yalnızca sunucuda ve ortam değişkenlerinde durur; tarayıcıya gönderilmez.
- `referans belgeleri/` git'e eklenmez (K-13). Oradaki dosyalar örnek ve başlangıç verisidir.

## Referans belgeleri

- `referans belgeleri/Stok & Fiyat 30.12.2026 15.36.xlsx` ve `trendyol-urun-listesi.xlsx`: Trendyol'daki yayındaki durum, başlangıç verisi.
- `referans belgeleri/trendyol-kanvas-yukleme.xlsx`: yeni ürün yükleme şablonu ve açılır menü değerleri.
- `referans belgeleri/Product_Delete.xlsx`: silme şablonu.
- `referans belgeleri/guncel_kargo_fiyatlari-20261005-tr.pdf`: Trendyol kargo tarifesi (KDV hariç).
- `referans belgeleri/Canvas tablo Trendyol fiyatları.html`: eski tek sayfalık araç; ölçüler, maliyetler, şablon alanları ve promptlar buradan alınır.
