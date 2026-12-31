import { type FiyatAyari, type Gider, karHesapla } from "./fiyat.ts";

export const KUPON_TURLERI = { urun: "Ürüne özel kupon", takip: "Mağaza takip kuponu", hedef: "Hedef kitle kuponu", yorum: "Yorum yap kazan kuponu" } as const;
export type KuponTuru = keyof typeof KUPON_TURLERI;

/** Trendyol raporundaki sonuçlar. Türüne göre bulunmayan alan null'dır. */
export type KuponRaporu = {
  durum: string; kullanilan: number; limit: number | null; toplanan: number | null; harcanan: number; siparis: number; satis: number; ciro: number;
  takipci: number | null; yorum: number | null;
};

/** Bundan az kullanılmış kupondan sonuç çıkarılmaz. */
export const EN_AZ_KULLANIM = 10;

/**
 * Kuponlu satışların tahmini kârı. Raporda ürün kırılımı olmadığı için ortalama satış fiyatına en yakın kanvas ölçüsünün maliyeti alınır.
 * basaBas: kuponun kendini ödemesi için, siparişlerin en az yüzde kaçı kupon olmasa gelmeyecek olmalıydı.
 */
export function kuponSonucu(r: KuponRaporu, olculer: { ad: string; fiyat: number; gider: Gider }[], ayar: FiyatAyari) {
  if (r.satis <= 0 || r.ciro <= 0 || !olculer.length) return null;
  const ortalama = r.ciro / r.satis;
  const olcu = olculer.reduce((a, b) => (Math.abs(b.fiyat - ortalama) < Math.abs(a.fiyat - ortalama) ? b : a));
  const toplam = (fiyat: number) => Math.round(karHesapla(fiyat, olcu.gider, ayar).kar * r.satis * 100) / 100;
  const kuponsuz = toplam(ortalama);
  const kar = toplam(Math.max(0, r.ciro - r.harcanan) / r.satis);
  return { olcu: olcu.ad, ortalama, kuponsuz, kar, basaBas: kuponsuz > 0 && kar > 0 ? Math.max(0, (1 - kar / kuponsuz) * 100) : null };
}

/** Kupona giden paranın ciroya oranı, yüzde; ciro yoksa null. */
export const indirimPayi = (r: { harcanan: number; ciro: number }) => (r.ciro > 0 ? (r.harcanan / r.ciro) * 100 : null);

export type KuponToplami = { ad: string; kupon: number; kullanilan: number; harcanan: number; siparis: number; ciro: number; takipci: number; yorum: number };

/** Kupon türüne göre toplamlar, cirosu yüksek olan başta. */
export function kuponToplamlari(kuponlar: { ad: string; rapor: KuponRaporu }[]): KuponToplami[] {
  const toplam = new Map<string, KuponToplami>();
  for (const { ad, rapor: r } of kuponlar) {
    const t = toplam.get(ad) ?? { ad, kupon: 0, kullanilan: 0, harcanan: 0, siparis: 0, ciro: 0, takipci: 0, yorum: 0 };
    t.kupon++;
    for (const k of ["kullanilan", "harcanan", "siparis", "ciro", "takipci", "yorum"] as const) t[k] = Math.round((t[k] + (r[k] ?? 0)) * 100) / 100;
    toplam.set(ad, t);
  }
  return [...toplam.values()].toSorted((a, b) => b.ciro - a.ciro);
}
