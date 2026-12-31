import type { KarlilikVerisi } from "../karlilik-verisi.ts";

export type KarlilikYorumu = { ozet: string; oneriler: string[] };

export const karlilikSemasi = { type: "object", properties: { ozet: { type: "string" }, oneriler: { type: "array", items: { type: "string" } } }, required: ["ozet", "oneriler"] };

/** Gemini'ye yalnızca toplamlar, ürün adları ve reklam sonuçları gider; sipariş ve müşteri bilgisi gitmez. */
export function karlilikIstemi({ bas, bit, donem, iadeler, reklamlar }: KarlilikVerisi) {
  const { urunler, karOrani, ...toplam } = donem;
  const reklam = reklamlar.filter((r) => r.rapor && r.rapor.harcanan > 0).slice(0, 30).map((r) => ({
    tur: r.tur, ad: r.ad, baslangic: r.baslangic, sonGun: r.sonGun, harcanan: r.rapor!.harcanan, tiklama: r.rapor!.tiklama, satis: r.rapor!.satis, ciro: r.rapor!.ciro,
    getiri: r.sonuc?.getiri && Math.round(r.sonuc.getiri * 10) / 10, donemdeHarcanan: r.donemde, sonuc: r.sonuc?.karar, tahminiKar: r.sonuc?.kar,
  }));
  return `Trendyol'da kanvas tablo satan küçük bir mağazanın kârlılığını yorumla. Mağaza sahibine sade Türkçeyle, kısa cümlelerle yaz.

Dönem: ${bas} / ${bit}
Dönem toplamı (JSON, TL): ${JSON.stringify(toplam)}
Reklam öncesi kârın ciroya oranı: ${karOrani === null ? "bilinmiyor" : `%${Math.round(karOrani * 1000) / 10}`}
Ürünler (JSON): ${JSON.stringify(urunler.slice(0, 40))}
İadeler, tasarım başına (JSON): ${JSON.stringify({ ...iadeler, urunler: iadeler.urunler.slice(0, 30) })}
Reklamlar, bütün zamanlar (JSON): ${JSON.stringify(reklam)}

Alanlar:
- ciro: satıcı indirimi düşülmüş satış, KDV dahil. komisyon, kargo, hizmet: KDV hariç giderler. reklam: dönem reklam giderinin adede eşit bölünmüş payı.
- kalan: bütün giderlerden sonra ama ürün maliyetinden önce kalan para. kar: maliyet de düşülmüş net kâr; null ise ürünün maliyeti bilinmiyor, o ürün için kârlı veya zararda deme.
- bilinen: yalnızca maliyeti bilinen satışların toplamı.
- sayi: teslim edilen (tamam), süren (bekliyor), iade ve iptal ürün adetleri (sipariş sayısı değil). iade veya iptal 0 ise yüklenen raporda yoktur; "iade almadınız" deme.
- iadeler: oran, satılan üründen yüzde kaçının iade edildiği; sebepler müşterinin seçtiği sebep ve adedi. tazmin kargonun hatasıdır, ürünün kusuru değildir. incele: satış ve iade sayısı karar için yeterli ve oran yüksek.
- getiri: reklam cirosu ÷ harcama. "az satış" sonucu olan reklam için kesin hüküm verme.

Kurallar:
- Yalnızca verilen sayıları kullan; yeni sayı hesaplama, sektör ortalaması veya kaynak uydurma.
- Mağaza kanvas tabloya yeni geçti; maliyeti bilinmeyenler artık satılmayan eski ürünlerdir. Eski ürünleri oneriler içinde hiç anma; onlar için fiyat, maliyet veya reklam önerme. Bilinen adet 0 ise yeni ürünler için neyin ölçüleceğini öner.
- İade önerisini yalnızca incele değeri true olan tasarım için yaz ve sebebe dayandır: görseli, açıklamayı veya ölçü bilgisini düzeltmek, paketlemeyi güçlendirmek ya da satıştan kaldırmak.
- ozet en çok 4 cümle, oneriler 1-4 madde. Öneri somut ve denenebilir olsun; dayanağı yoksa önce neyin ölçülmesi gerektiğini söylesin.`;
}

export function karlilikYorumuOku(ham: unknown): KarlilikYorumu | null {
  const { ozet, oneriler } = (ham ?? {}) as Partial<Record<keyof KarlilikYorumu, unknown>>;
  if (typeof ozet !== "string" || !Array.isArray(oneriler)) return null;
  return { ozet, oneriler: oneriler.filter((o) => typeof o === "string") };
}
