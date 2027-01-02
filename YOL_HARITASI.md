# Woodretro Trendyol Envanter Sistemi — Yol Haritası

Son güncelleme: 31.12.2026

Bu dosya projenin kapsamını ve sırasını belirler. Burada yazmayan bir iş yapılmaz; yeni fikirler en alttaki **Sonra** listesine eklenir. Kararların gerekçeleri [KARARLAR.md](KARARLAR.md) dosyasındadır.

## Amaç

Trendyol'daki kanvas tablo işini tek bir web uygulamasından yürütmek. Önem sırasıyla:

1. **Tasarım ve görsel:** Elinizdeki resimlerden 8 ürün görselini (mockup) yapay zekâ destekli olarak hızla hazırlamak. Kanvasta satışı en çok görsel belirliyor, ürün yüklemeyi en çok bu hızlandırıyor.
2. **Hızlı listeleme:** İlk ay onlarca tasarımı Trendyol'a yüklemek.
3. **Ölçü bazında fiyat:** Fiyatları ölçüye göre yönetip bütün tasarımlara tek Excel'le uygulamak.
4. **Doğru kâr:** Kargo tarifesi, komisyon ve vergilerle gerçek kârı görmek; kâr hedefinin altına düşenleri yakalamak.
5. **Kampanya kontrolü:** Trendyol tekliflerinin ve kuponların kâr mı zarar mı ettiğini, indirimin yasal kurala uyup uymadığını hızla görmek.
6. **Tanıtım:** Tabloların hikâyesini Instagram'da düzenli anlatıp Trendyol mağazasına ziyaretçi getirmek (K-78).

## Kapsam dışı (yapılmayacaklar)

- Trendyol API bağlantısı. Trendyol ile tüm alışveriş Excel dosyasıyla yapılır.
- Muhasebe, fatura, sipariş ve kargo takibi. Sipariş raporu yalnızca kârlılık hesabı için okunur (K-62).
- Baskı dosyası hazırlama; CorelDRAW'da elle yapılır (K-39).
- Mockupların sistemde saklanması. Bilgisayara iner; sistemde yalnızca Trendyol görsel linkleri tutulur (K-26, K-31).
- Yapay zekâ ile yeni tablo deseni üretimi. Desenler elinizdeki resimlerdir (K-31).
- Gerçek stok sayımı. Stok sanaldır, üretim siparişe göre birkaç saatte yapılır.
- Çok kullanıcı ve yetki yönetimi. Tek kullanıcı vardır.
- Diğer pazaryerleri.
- TikTok ve Pinterest paylaşımı (K-78).
- Maliyetin otomatik hesaplanması. Maliyetler ölçü başına elle girilir.
- Kampanya bitince fiyatı eski haline döndürme. Trendyol bunu kendisi yapıyor (K-20).

## Teknik çerçeve

- Next.js (TypeScript), Vercel'in ücretsiz planında yayın, kod GitHub'da (herkese açık depo, K-32).
- Supabase: veritabanı ve giriş (tek kullanıcı, e-posta ve şifre, yeni kayıt kapalı).
- Supabase ücretsiz planda bir hafta kullanılmayan projeyi duraklatıyor; Vercel'in günlük otomatik görevi projeyi her gün kısaca uyandırır (K-22).
- Kırpma, ölçü rehberi ve ZIP tarayıcıda hazırlanır; Gemini'ye resmin küçültülmüş hali sunucu üzerinden gider.
- Yapay zekâ: mockup sahneleri için bir görsel sağlayıcısı (Google Gemini, K-34), metin önerisi için aynı Gemini hesabı (K-58). Anahtarlar yalnızca Vercel'de gizli değişken olarak durur.

## Ana kavramlar

- **Tasarım:** Bir tablo deseni, örneğin Yıldızlı Gece. Model kodu, adı, serisi, tema, renk, başlık, açıklama, kaynak görsel ve 8 görsel linki vardır.
- **Kaynak görsel:** Desenin en yüksek çözünürlüklü hali: elinizdeki resim; telif süresi dolmuş bir eser veya sizin tasarımınız.
- **Seri:** Ölçülerin oranı: 3:2, 1:2, 3:4.
- **Ölçü:** Bir serideki ebat (yükseklik × en). Maliyeti ve **satış fiyatı** ölçü düzeyinde tanımlanır; paket desisi hesaplanır.
- **Varyant:** Tasarım × ölçü. Barkodu, sanal stoku ve satış durumu vardır. Fiyatı ölçüden gelir; gerekirse tek varyant için istisna fiyat verilebilir (K-21).
- **Mockup:** Trendyol'a yüklenen 1200×1800 ürün görseli. Tasarım başına 8 adet.
- **Teklif:** Trendyol'un bir varyant için önerdiği fiyat ve komisyon oranı. Bir varyantta 4-5 teklif olabilir.

## Aşamalar

Her aşama, bitti ölçütleri sağlanmadan kapanmaz ve sonraki aşamaya geçilmez.

### Aşama 0 — Kurulum
- GitHub'da depo (herkese açık, K-32), Next.js projesi, Supabase projesi, Vercel bağlantısı.
- Giriş ekranı (tek kullanıcı), yeni kayıt kapalı.
- Supabase'i uyanık tutan günlük otomatik görev.
- `referans belgeleri/` klasörü depoya girmez.

**Bitti ölçütü:** Canlı Vercel adresinde iki farklı bilgisayardan giriş yapılabiliyor, giriş yapmadan hiçbir sayfa açılmıyor, günlük görev çalışıyor.

> Durum (30.12.2026): Kurulum canlıda. İki kontrol açık: iki farklı bilgisayardan giriş ve günlük görevin kendiliğinden çalışması. Aşama 1 bunlar beklenmeden başladı (K-33).

### Aşama 1 — Veri ve içe aktarma
- Veritabanı tabloları: tasarımlar, seriler, ölçüler, varyantlar, ayarlar, sabit bilgiler (üretici, adres, KEP, kullanım talimatı, paket görseli linkleri), kargo tarifesi, dosya geçmişi.
- Ölçüler, maliyetler ve ölçü fiyatlarının eski fiyat sayfasından aktarılması. Her ölçüde tek maliyet tutarı.
- Kargo tarifesinin aktarılması: yalnızca Trendyol Express (TEX) ve Aras sütunları (5 Ekim 2026, KDV hariç).
- Trendyol "Stok & Fiyat" ve "Ürün listesi" dosyalarının içe aktarılması. İki kanvas tasarımı (TugraSüleymanSah, StaryNight) **yayında** (K-50), eski MDF ürünleri **beklemede** işaretli gelir. Beklemedekiler siz karar verene kadar Trendyol'da kalır (K-25).
- **Tam yedek indir / geri yükle:** bütün veriler tek dosya olarak (K-22).

**Bitti ölçütü:** 327 satırın tamamı içeri alınmış; 16 kanvas ve 311 beklemede satır dosyalarla tutuyor; maliyet ve fiyatlar ekrandan değiştirilebiliyor; alınan yedek boş bir veritabanına geri yüklenip aynı sonuç görülüyor.

> Durum (30.12.2026): Tamamlandı. Dosyalar canlı veritabanına aktarıldı; satır sayıları ve yedeğin boş veritabanına geri yüklenmesi gerçek dosyalarla geçici bir veritabanında doğrulandı. 1:2 ve 3:4 fiyatları 3:2 serisinin yayındaki fiyatlarını veren formülle hesaplandı, gözden geçirilecek.

### Aşama 2 — Tasarım stüdyosu
En önemli aşama (K-27). Baskı dosyası kısmı (2b) kapsamdan çıktı (K-39).

**2a — Yapay zekâ ile mockup üretimi**
- Görsel sağlayıcısı: Google Gemini API, `gemini-nano-banana-3` (K-34).
- Elinizdeki resim (kaynak görsel) yüklenir; seçilen serinin oranına göre kırpma alanı ekranda ayarlanır.
- Tek yükleme, tek düğme: seri ve yön (yatay/dikey, K-49) resmin oranından, model kodu dosya adından önerilir; Yeni ürün formuna tek tıkla taşınır (K-65).
- Karanlık resim, dosya değiştirilmeden kaydırıcıyla aydınlatılır; sekiz görsel de aydınlatılmış resimden üretilir (K-68).
- 6 oda görseli (ana görsel olan salon, genç odası, yatak odası, çalışma odası, antre, ikinci salon) ve 3 bölümlü detay görselini (kalınlık, köşe katlaması, arka yüz) Gemini, tablo resmini görerek üretir. Yakın çekim; her odada ayrı dekorasyon tarzı ve kamera açısı (K-37); duvarlar açık renk ve lekesiz (K-69). Kullanıcı kontrol eder, beğenmediğini tek tek yeniden ürettirir (K-36).
- Kodla hazırlanan: ölçü rehberi (220 cm'lik kanepenin üstünde 8 ölçü, gerçek ölçekte, orijinal resimle).
- Tek tıkla tasarım başına 8 görsel; birden çok tasarım için toplu üretim. Çıktı 1200×1800 JPG, ZIP olarak bilgisayara iner ve orada saklanır; dosya adları tasarımın model koduyla benzersiz (ör. modelkodu_1.jpg … modelkodu_8.jpg). Görseller bütün ölçülerde ortak olduğu için barkod yerine model kodu kullanılır.
- Link yapıştırma yardımcısı: Görselleri Trendyol'a siz yüklersiniz. Görsel Kütüphanesi'nden alınan linkler bir kutuya herhangi bir sırayla toplu yapıştırılır. Kütüphane linki dosya adını koruduğu için (…/tugra1.jpeg) sistem her linki dosya adından doğru tasarıma ve görsel sırasına kendisi yerleştirir; eşleşmeyen link uyarı verir (K-29).

**Bitti ölçütü:** Gerçek bir tasarım (The Embrace) için 8 görsel sistemden çıkmış, Trendyol Görsel Kütüphanesi'ne yüklenmiş ve linkleri sisteme kaydedilmiş.

> Durum (30.12.2026): Mockup üretimi (tek tek ve toplu) ve link yapıştırma ekranı yazıldı. 31.12.2026: The Embrace'in görselleri kütüphaneye yüklendi, linkleri kaydedildi; bitti ölçütü sağlandı.

### Aşama 3 — Yeni ürün ve Trendyol Excel dosyaları
- Hızlı yeni ürün ekleme: tasarım stüdyosunda hazırlanan tasarım seçilir; seri, tema, renk ve görsel linkleri girilir; ölçüler seriden otomatik gelir. Onlarca tasarım art arda eklenebilmeli.
- Barkodlar Türkçe harf içermeyen sabit düzenle otomatik üretilir (K-05).
- Başlık ve açıklama şablonla otomatik yazılır. Başlıkta ölçü geçmez, kanıtlanamayan ifade kullanılmaz. Şablon ayarlardan düzenlenir (K-23).
- Yeni ürün yükleme dosyası: mevcut şablondaki bütün alanlar, açılır menü değerleri ve sabit bilgiler dahil; birden çok tasarım tek dosyada.
- Stok ve fiyat güncelleme dosyası: yalnızca değişen varyantlar. Bir ölçünün fiyatı değişince o ölçüdeki bütün varyantlar tek dosyaya girer. Fiyatlar bu aşamada ölçü fiyat listesinden gelir; kâr hesabı Aşama 4'te eklenir.
- Satışa kapatma (stok 0) ve silme dosyaları.
- Karşılaştırma: Trendyol'dan indirilen güncel Stok & Fiyat dosyası yüklenince sistemle farklar listelenir.
- Xprinter etiketi (PDF) ve kullanım talimatı görseli, eski sayfadaki gibi.
- İndirilen her dosya geçmişe kaydedilir.

**Bitti ölçütü:** Sistemden inen bir yeni ürün dosyası ve bir stok ve fiyat dosyası Trendyol'da hatasız kabul edilmiş.

> Durum (30.12.2026): Başladı (K-41). Yeni ürün ekleme, barkod, başlık ve açıklama şablonu, yeni ürün yükleme dosyası, stok ve fiyat, satışa kapatma, silme dosyaları, karşılaştırma, etiket ve kullanım talimatı görseli yazıldı. 31.12.2026: ilk yeni ürün dosyasını (The Embrace, Gustav Klimt, 1:2) Trendyol hatasız kabul etti, ürün onaylandı. Yayındaki ürünün başlık, açıklama, desi ve görsellerini güncelleme dosyası yazıldı (K-52). Fiyat güncelleme dosyası da kabul edildi. **Aşama 3 bitti (K-53).**

> Trendyol dosyaları için eski "Canvas tablo Trendyol fiyatları" sayfasına artık gerek yok; kâr hesabı Aşama 4'e kadar oradadır.

### Aşama 4 — Fiyat motoru
- Tek bir hesap fonksiyonu (formül aşağıda). Ölçü bazında elle kargo ve komisyon değiştirilebilir (K-54).
- Desi: (yükseklik + 2) × (en + 2) × 5 ÷ 3000, yukarı yuvarlanır. Paket her yönden 1 cm baloncuklu naylon ve karton payı alır; 5 cm = 3 cm kasa + 2 cm pay (K-18).
- Kargo: varsayılan firma ayardan seçilir (TEX veya Aras); ölçü tablosunda iki firmanın ücreti yan yana görünür.
- İade payı: ayarlarda "beklenen iade oranı %", başlangıçta %0 (K-19).
- Her ölçü ve varyantta: satış fiyatı, net kâr, kâr oranı, **başa baş fiyatı** ve asgari kâr ayarına göre **asgari kabul fiyatı**.
- **Kâr hedefinin altında** uyarı listesi: maliyet, tarife, komisyon veya fiyat değişince hedefin altına düşen ölçü ve varyantlar ana sayfada listelenir.
- Kargo tarifesi değişince yeni PDF Ayarlar sayfasına yüklenir (K-66).
- Hesap fonksiyonu için otomatik testler.

**Bitti ölçütü:** Seçilen 5 ölçünün kârı elle yapılan hesapla kuruşu kuruşuna aynı; bir maliyet değiştirildiğinde etkilenen ölçüler uyarı listesinde görünüyor; bir siparişin hakediş detayı formülle karşılaştırılmış.

> Durum (31.12.2026): Başladı. Kâr hesabı, başa baş, asgari ve hedef fiyat, TEX ve Aras karşılaştırması, ölçüye özel kargo ve komisyon, ana sayfada uyarı listesi yazıldı (K-54). Kalanlar: kullanıcının hedef ve asgari kârı belirlemesi, bir siparişin hakediş detayıyla karşılaştırma.

#### Fiyat ve kâr formülü (K-14, K-17, K-19)

Satış fiyatı **P** (KDV dahil), KDV %20, komisyon oranı **c**, iade oranı **i**:

| Kalem | Hesap |
|---|---|
| Net satış (KDV hariç) | P ÷ 1,20 |
| Komisyon gideri (KDV hariç) | P × c ÷ 1,20 |
| Kargo gideri | Tarifedeki fiyat (zaten KDV hariç) |
| Hizmet bedeli (KDV hariç) | Hizmet bedeli ÷ 1,20 |
| Reklam payı | Adet başına girilen tutar, olduğu gibi (K-62) |
| Maliyet | Girilen tutar, olduğu gibi (KDV ayrımı yapılmaz) |
| İade payı | i × kargo × 2 (gidiş ve dönüş kargosu) |
| **Net kâr (vergi öncesi)** | Net satış − komisyon − kargo − hizmet bedeli − maliyet − iade payı − reklam payı |
| Stopaj (%1) | P ÷ 1,20 × %1. Kârdan düşülmez; ayrıca gösterilir |
| Hesaba geçen tutar | P − P × c − kargo × 1,20 − hizmet bedeli − stopaj |

- Satıştaki KDV'yi devlete siz ödersiniz. Faturalı giderler yalnızca Trendyol komisyonu, hizmet bedeli ve kargo sayılır, bunların KDV'si indirilir. Maliyette KDV ayrımı yapılmaz; faturalı alımlardan indirilen KDV ek kâr olarak kalır.
- Stopaj gelir vergisinin peşin ödenmesidir; beyannamede ödenecek vergiden düşülür. Bu yüzden kârdan düşülmez, ama hesaba geçen parayı azalttığı için ayrıca gösterilir.
- Net kâr gelir vergisinden önceki kârdır.
- Doğrulanacak varsayım: komisyon KDV dahil fiyattan hesaplanıyor ve komisyon tutarının içinde KDV var.

### Aşama 5 — Kampanya yönetimi
- **5a Hesaplayıcı:** Ürün veya ölçü seçilir; her satıra teklif fiyatı ve komisyon % yazılır (Ürün Komisyon Tarifeleri'ndeki 4 fiyat aralığı gibi), Enter ile sonraki kutuya geçilir. Üstüne binen sepet indirimi, X al Y öde ve kupon da girilir. Net kâr, kâr oranı ve sonuç yazarken görünür. Aynı indirimin bütün ölçülerdeki etkisi ve ölçü başına verilebilecek en yüksek indirim listelenir.
- **5b Yasal fiyat kontrolü (K-56):** Trendyol'daki fiyat değişiklikleri kaydedilir. Teklifin gerçek indirim oranı son 10 günün en düşük fiyatına göre gösterilir; art arda kampanyada uyarı verilir ve normal fiyatın yeniden referans olacağı tarih hesaplanır.
- **5c Kayıt ve Excel:** Trendyol'un `coklu-kampanya` dosyası yüklenir; uygun kanvas ürünler kâr ve yasal kontrolle listelenir, seçilenlerin fiyatı yazılmış dosya iner (K-57). Kupon, açılmadan önce bütün ölçülerdeki kârı ve toplam yüküyle denenir. Kampanya, kupon ve teklifler tarih ve kararla (katıldım / katılmadım) saklanır.
- **5d Kupon takibi (K-61, sonradan eklendi):** Trendyol'un dört kupon raporu birlikte yüklenir; kuponlar sistemdeki kayıtlarla eşleşir, tahmini net kâr ve başa baş oranı görünür, yapay zekâ yorumlar. Mağazanın 77 kuponluk gerçek raporlarıyla denendi.
- Ekran telefonda rahat kullanılır.

**Bitti ölçütü:** 5 tekliflik bir değerlendirme telefondan bir dakikadan kısa sürede yapılabiliyor; bir kampanya katılım dosyası Trendyol'da kabul edilmiş; fiyatı yakın zamanda düşmüş bir üründe yasal uyarı görünüyor.

> Durum (31.12.2026): **Bitti** (kullanıcı onayı). 5a, 5b ve 5c canlıda. Katılım dosyası 3 ürünle Trendyol'da kabul edildi (kullanıcı beyanı); indirimin satış sayfasında göründüğü henüz doğrulanmadı. Komisyon tarifesi, etiket ve flaş Excel'leri şablon gelince eklenir. Doğrulanacak: kupon ve sepet indiriminde komisyonun indirimli tutardan kesildiği (ikincil kaynak), Trendyol'un karşıladığı payın komisyona etkisi.

### Aşama 6 — Yapay zekâ metin önerisi
- Şablonla yazılan başlık ve açıklamanın yanında "yapay zekâ ile öner" düğmesi: tablo görseli ve tasarım adından Türkçe başlık ve açıklama. Öneri onaylanmadan kaydedilmez (K-11).
- Aynı öneri, yayındaki ürünlerin metnini güncelleme ekranında da kullanılır (K-58).

**Bitti ölçütü:** 3 tasarım için yapay zekâ önerisi alınmış, düzenlenip kaydedilmiş.

> Durum (31.12.2026): Yazıldı; 3 tasarımla deneme kullanıcıda.

### Aşama 7 — Kârlılık ve reklam (K-62, sonradan eklendi)
- **Reklam kaydı:** Trendyol'da elle açılan reklam sisteme yazılır; mağaza, ürün ve influencer reklam raporları yüklenince harcama ve satış kayda işlenir.
- **Sipariş raporu:** Trendyol sipariş Excel'i yüklenir; gerçek komisyon, indirim ve faturalanan kargo okunur. Tekrar yüklenen sipariş çoğalmaz.
- **Dönem kârlılığı:** Seçilen tarih aralığında ciro, komisyon, kargo, hizmet bedeli, reklam, maliyet ve net kâr; ürün ürün ve toplam. Maliyeti bilinmeyen ürün ayrı gösterilir, kârı uydurulmaz.
- **İadeler (K-63):** İade raporu yüklenir (iade edilen sipariş, sipariş raporunda "Teslim Edildi" kalır; gerçek raporla doğrulandı); tasarım başına iade oranı, sebepleri ve gideri görünür. Gerçek iade oranı tek tuşla fiyat hesabına yazılabilir.
- **Yalnızca yeni ürünler (K-64):** Eski ürünler varsayılan olarak hesaba girmez; dönemin kayıtları sayfadan silinebilir.
- **Reklam payı:** Dönemin reklam gideri ÷ teslim edilen adet. Tek tuşla fiyat hesabına yazılır; bütün kâr ve kampanya hesapları bunu düşer.
- Yapay zekâ sonucu yorumlar; sayıları kod hesaplar.

**Bitti ölçütü:** Yeni ürünlerin satıldığı bir ayın sipariş ve reklam raporları yüklenmiş, bir siparişin kârı hakediş detayıyla karşılaştırılmış, reklam payı fiyat hesabına yazılmış.

> Durum (31.12.2026): Yazıldı; yeni ürün satışı bekleniyor. Doğrulanacak: reklam harcamasının KDV dahil olup olmadığı (şimdilik tamamı gider sayılır), "Tazmin" bedelinin satıcıya ödendiği.

### Aşama 8 — Instagram tanıtımı (K-78, sonradan eklendi)
- **8a Deneme videosu:** The Embrace için bir video: dikey, 60-90 saniye, detaylara yakınlaşma, Türkçe seslendirme, altyazı, müzik, sonda profile çağrı. Kullanıcı beğenmeden 8b'ye geçilmez.
- **8b Video ekranı:** Ürün seçilir. Eser hakkında güvenilir bilgi varsa kaynağıyla anlatım, yoksa tablonun konusundan masal yazılır. Kullanıcı metni onaylar, detayları seçer, video tarayıcıda hazırlanır.
- **8c Kaydırmalı gönderi:** Onaylanan anlatımdan kapak, detay ve oda sayfaları; 1080 × 1350 JPG ve açıklama metni.
- **8d Otomatik paylaşım:** Onaylanan video, kaydırmalı gönderi ve hikâye sıraya girer; Meta'nın resmî Instagram bağlantısıyla bilgisayar kapalıyken de paylaşılır. Başlangıçta günde 1 gönderi ve 1 hikâye; saat ve sürüm değişir, aynı tablo arka arkaya gelmez.
- **8e Ürünle birlikte hazırlama:** Yeni ürün oluşturulurken başlık ve açıklamayla birlikte video ve gönderi metinleri de yazılır; tek onaydan sonra hazırlanıp sıraya girer. Elle hazırlama ekranı kalır.
- **8f Sonuçlar ve iyileştirme:** İzlenme, izleme süresi, ilk saniyelerde geçme, kaydetme ve paylaşma günlük çekilir. İyi giden saat, tarz ve açılış daha sık seçilir. Yeterli paylaşım birikmeden sonuç çıkarılmaz; satışla bağ kurulamaz.

**Bitti ölçütü:** 3 tablonun videosu panelde hazırlanmış, onaylanmış ve Instagram'da kendiliğinden paylaşılmış.

> Durum (02.01.2027): 8a bitti; The Embrace'in iki sürümünü kullanıcı onayladı (konuşma sırasında müzik kısık). 8b yazıldı ve denendi; canlıda; kullanıcının panelde hazırlayacağı ilk video bekleniyor. 8c yazıldı ve denendi.

## Değişiklik kuralı

- Kapsama yeni bir iş eklemek veya bir aşamayı değiştirmek için önce bu dosya güncellenir, gerekçesi KARARLAR.md'ye yazılır.
- Aşama içinde çıkan yeni fikirler **Sonra** listesine eklenir, o aşama bitmeden yapılmaz.

## Açık sorular

- **Linkler:** Kütüphaneye çoklu yükleme var, linkler tek tek kopyalanıyor; yapıştırma kutusu tek tek ve art arda yapıştırmaya göre tasarlanır.
- **Telif:** Yüklenen resimlerde telifli eser, marka ve karakter kullanılmaz; ünlü eserlerde yalnızca telif süresi dolmuş olanlar (K-28).
- Komisyonun KDV'li fiyattan hesaplandığı; bir siparişin hakediş detayıyla doğrulanacak (Aşama 4).

## Sonra (henüz kapsamda değil)

- Etiketin görsel düzeni ve Xprinter'da deneme baskısı (kullanıcı en sona bıraktı).
- Yıldızlı Gece'nin Trendyol'daki başlığı (31.12.2026'daki güncellemede değişmedi).
- Köpek serisi (ölçülerinin anlamı netleşince).
- **Kampanya takvimi (yayındaki tasarım sayısı 10 olunca; "kampanyada" ve "dinleniyor" etiketleri Özet'te var, K-72):** Kampanya bölümünde her tasarımın durumu: hazır, kampanyada (bitişi) veya dinleniyor (hazır olacağı gün). Fiyat geçmişi, fiyat artışı, ve katılınan kampanyalardan hesaplanır; kupon girmez (K-56, K-77); katılım Excel'inde dinlenenler işaretli gelir. A/B/C grup önerisi: 5 gün kampanya, 10 gün dinlenme, tasarıma göre. Yalnızca önerir.
- Teklif geçmişinden "hangi komisyonda kabul ettim" raporu.
- Eski MDF ürünlerinin toplu silinmesi (kanvas ürünler mağazayı doldurunca).
- Görsel Kütüphanesi sayfasındaki bütün linkleri tek tıkla kopyalayan tarayıcı yer imi (bookmarklet); link kopyalama çok zaman alırsa.
