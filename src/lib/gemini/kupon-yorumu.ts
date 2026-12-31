import { EN_AZ_KULLANIM, type KuponToplami } from "../kupon.ts";

export const KARARLAR = ["tekrarla", "değiştir", "bırak", "veri yetersiz"] as const;
export type KuponKarari = (typeof KARARLAR)[number];
export type KuponYorumu = { ozet: string; kuponlar: { no: number; karar: KuponKarari; gerekce: string }[]; oneriler: string[] };
/** Gemini'ye giden satır; müşteri veya mağaza bilgisi taşımaz. */
export type YorumSatiri = { no: number; tur: string; tarih: string; indirim: string; kapsam: string; kullanilan: number; [alan: string]: string | number | null };

export const yorumSemasi = {
  type: "object",
  properties: {
    ozet: { type: "string" },
    kuponlar: { type: "array", items: { type: "object", properties: { no: { type: "integer" }, karar: { type: "string", enum: [...KARARLAR] }, gerekce: { type: "string" } }, required: ["no", "karar", "gerekce"] } },
    oneriler: { type: "array", items: { type: "string" } },
  },
  required: ["ozet", "kuponlar", "oneriler"],
};

export const yorumIstemi = (satirlar: YorumSatiri[], toplamlar: KuponToplami[], bugun: string) => `Trendyol'da kanvas tablo satan küçük bir mağazanın kupon sonuçlarını yorumla. Mağaza sahibine sade Türkçeyle, kısa cümlelerle yaz.

Bugün: ${bugun}
Türlere göre bütün kuponların toplamı (JSON): ${JSON.stringify(toplamlar)}
En az ${EN_AZ_KULLANIM} kez kullanılmış kuponlar (JSON): ${JSON.stringify(satirlar)}

Alanlar:
- harcanan: kupona giden para. indirimPayiYuzde: bunun ciroya oranı.
- karar: "tekrarla" sürdür veya aynısını yeniden aç, "değiştir" farklı koşulla dene, "bırak" bu tür kuponu bir daha açma demektir.
- tahminiKar: kupon indirimi, komisyon, kargo ve maliyet düşüldükten sonra bu siparişlerden kalan para. Yalnızca kanvas tasarımına özel kuponda vardır; boşsa kâr bilinmiyor, kârlılık hakkında konuşma.
- basaBasYuzde: kuponun kendini ödemesi için siparişlerin en az yüzde kaçı kupon sayesinde gelmiş olmalıydı. Düşükse kupon güvenlidir, yüksekse risklidir. Boşsa hesaplanamadı veya zarar var.
- toplanan, takipci, yorum: yalnızca o kupon türünde bulunur.

Kurallar:
- Yalnızca verilen sayıları kullan; yeni sayı hesaplama, sektör ortalaması veya kaynak uydurma.
- Kuponsuz satışlar bilinmiyor; "kupon satışı artırdı" diye kesin konuşma.
- kuponlar listesinde verilen her kupona karar yaz; toplamları ozet ve oneriler için kullan.
- Mağaza kanvas tabloya yeni geçti; geçmiş kuponların çoğu eski ürünlerle ilgilidir. Bunu hesaba kat.
- Farklı kuponların dönemi ve kitlesi farklıdır; karşılaştırırken bunu belirt.
- Takip ve yorum kuponlarında kazanılan takipçi ve yorumu da değerlendir.
- ozet en çok 3 cümle, her gerekce en çok 2 cümle, oneriler 1-3 madde. Öneri, denenecek bir sonraki kuponu somut anlatsın; dayanağı yoksa önce neyin ölçülmesi gerektiğini söylesin.`;

/** Yanıtı doğrular; az kullanılmış kuponun kararını modele bırakmaz. */
export function yorumOku(ham: unknown, satirlar: YorumSatiri[]): KuponYorumu | null {
  const { ozet, kuponlar, oneriler } = (ham ?? {}) as Partial<Record<keyof KuponYorumu, unknown>>;
  if (typeof ozet !== "string" || !Array.isArray(kuponlar) || !Array.isArray(oneriler)) return null;
  return {
    ozet,
    oneriler: oneriler.filter((o) => typeof o === "string"),
    kuponlar: satirlar.flatMap((s) => {
      const k = kuponlar.find((x) => x?.no === s.no);
      if (!k || !KARARLAR.includes(k.karar) || typeof k.gerekce !== "string") return [];
      return [{ no: s.no, gerekce: k.gerekce, karar: s.kullanilan < EN_AZ_KULLANIM ? ("veri yetersiz" as const) : k.karar }];
    }),
  };
}
