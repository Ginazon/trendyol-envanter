import { EN_UZUN_BASLIK } from "../trendyol/yukleme.ts";

export type Oneri = { baslik: string; aciklama: string };

export const oneriSemasi = {
  type: "object",
  properties: { baslik: { type: "string" }, aciklama: { type: "string" } },
  required: ["baslik", "aciklama"],
};

/** ornekBaslik ve urunBilgisi kullanıcının kendi şablonudur; ürün hakkında tek bilgi kaynağı odur. */
export const oneriIstemi = ({ ad, tema, ornekBaslik, urunBilgisi }: { ad: string; tema: string; ornekBaslik: string; urunBilgisi: string }) => `Trendyol'da satılan bir kanvas tablo için Türkçe başlık ve açıklama yaz. Ekteki görsel tablonun kendisidir ya da tablonun bir odadaki fotoğrafıdır; yalnızca tablodaki resmi anlat, odayı ve eşyaları anlatma.

Tablo adı: ${ad}${tema ? `\nTema: ${tema}` : ""}
Örnek başlık: ${ornekBaslik}
Ürün bilgisi: ${urunBilgisi}

Başlık:
- 70 ile ${EN_UZUN_BASLIK - 5} karakter arasında; "Kanvas Tablo" ifadesi geçsin, her kelime büyük harfle başlasın.
- Müşterinin aramada yazacağı kelimeleri kullan: tablonun konusu, tarzı veya baskın rengi, kullanılacağı oda. Aynı kelimeyi tekrarlama.

Açıklama:
- 4-6 kısa cümle, düz metin. İlk iki cümle tablodaki konuyu ve renkleri anlatsın, bir cümle hangi oda ve dekorasyona uyduğunu söylesin.
- Kalan cümlelerde ürün bilgisindeki kalınlık, kasa, çerçeve ve renk farkı uyarısını anlamını değiştirmeden aktar.

Yasaklar:
- Ürün bilgisinde olmayan hiçbir özellik, malzeme, baskı tekniği, dayanıklılık, garanti, kargo, hediye veya indirim iddiası yazma.
- Ürün baskıdır: fırça darbesi, boya dokusu, kabartma veya elle yapıldığını düşündüren ifade kullanma.
- Tablonun ölçüsünü yazma; bir metin bütün ölçülerde kullanılır.
- Tablo adında geçmeyen sanatçı, eser, marka veya kişi adı yazma. Emin olmadığın şeyi yazma; yazım yanlışı bırakma.
- "En iyi", "eşsiz", "orijinal", "1. sınıf" gibi övgüler, emoji, tırnak işareti, süslü parantez ve HTML kullanma.`;

/** Modelin yanıtını düz metne indirir; beklenen alanlar yoksa null. */
export function oneriOku(ham: unknown): Oneri | null {
  const { baslik, aciklama } = (ham ?? {}) as Record<string, unknown>;
  if (typeof baslik !== "string" || typeof aciklama !== "string") return null;
  const temizle = (s: string) => s.replace(/<[^>]*>/g, " ").replace(/[{}"“”]/g, "").replace(/\s+/g, " ").trim();
  const sonuc = { baslik: temizle(baslik), aciklama: temizle(aciklama) };
  return sonuc.baslik && sonuc.aciklama ? sonuc : null;
}

const IDDIALAR = ["en iyi", "en kaliteli", "eşsiz", "orijinal", "birinci sınıf", "1. sınıf", "garanti", "su geçirmez", "solmaz", "uv", "el yapımı", "el boyama", "yağlı boya", "fırça", "doku", "hediye", "ücretsiz", "indirim", "lisanslı", "antibakteriyel", "ömür boyu"];

/** Kullanıcının bakması gereken yerler. Kendi ürün bilgisinde geçen ifade uyarı sayılmaz. */
export function oneriUyarilari({ baslik, aciklama }: Oneri, urunBilgisi: string): string[] {
  const kucuk = (s: string) => s.toLocaleLowerCase("tr");
  const metin = kucuk(`${baslik} ${aciklama}`);
  const gecer = (m: string, soz: string) => new RegExp(`(?<![\\p{L}\\d])${soz.replaceAll(".", "\\.")}`, "u").test(m);
  const iddia = IDDIALAR.filter((s) => gecer(metin, s) && !gecer(kucuk(urunBilgisi), s));
  return [
    ...(baslik.length > EN_UZUN_BASLIK ? [`başlık ${baslik.length} karakter, en çok ${EN_UZUN_BASLIK} olabilir`] : []),
    ...(/\d+\s*[x×]\s*\d+/i.test(metin) ? ["metinde ölçü geçiyor"] : []),
    ...(iddia.length ? [`ürün bilginizde olmayan ifade: ${iddia.join(", ")}`] : []),
  ];
}
