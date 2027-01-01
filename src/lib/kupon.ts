import { gunEkle, type Katman, type Promosyon } from "./kampanya.ts";
import { type FiyatAyari, type Gider, karHesapla } from "./fiyat.ts";

export const KUPON_TURLERI = { urun: "Üründen Kazan", takip: "Takipçi Kazan", yorum: "Yorum Yap Kazan", hedef: "Hedef Kitle" } as const;
export type KuponTuru = keyof typeof KUPON_TURLERI;

/** K-74 öncesinde kaydedilen kuponların adları. */
const ESKI_ADLAR: Record<string, string> = { "Ürüne özel kupon": KUPON_TURLERI.urun, "Mağaza takip kuponu": KUPON_TURLERI.takip, "Hedef kitle kuponu": KUPON_TURLERI.hedef, "Yorum yap kazan kuponu": KUPON_TURLERI.yorum };
export const kuponAdi = (ad: string) => ESKI_ADLAR[ad] ?? ad;

export type KuponKapsami = "tum" | "kategori" | "secili";
export type KuponKurali = { aciklama: string; kapsamlar: KuponKapsami[]; saat: boolean; yuzde: boolean; /** Alt limit ve adet sorulur. */ sinirli: boolean; /** Bitiş için önerilen gün. */ gun: number; iptal: string };
const KAZANAN = "İstediğiniz zaman iptal edebilirsiniz; kuponu kazanmış müşteri yine kullanabilir.";
/** Trendyol'un kupon ekranlarındaki kurallar (K-74). */
export const KUPON_KURALLARI: Record<KuponTuru, KuponKurali> = {
  urun: { aciklama: "Ürün sayfasını ziyaret eden müşteri kupon kazanır.", kapsamlar: ["tum", "kategori", "secili"], saat: true, yuzde: true, sinirli: true, gun: 29, iptal: KAZANAN },
  takip: { aciklama: "Mağazanızı takip eden müşteri kupon kazanır.", kapsamlar: ["tum"], saat: false, yuzde: true, sinirli: true, gun: 29, iptal: KAZANAN },
  yorum: { aciklama: "Ürününüze yorum yapan müşteri, yorumu onaylanınca kupon kazanır.", kapsamlar: ["tum", "secili"], saat: false, yuzde: false, sinirli: false, gun: 24, iptal: "İlk 12 saatten sonra iptal edilemez." },
  hedef: { aciklama: "Seçtiğiniz müşteri kitlesine kupon tanımlanır.", kapsamlar: ["tum", "kategori"], saat: false, yuzde: false, sinirli: true, gun: 6, iptal: "Başladıktan sonraki ilk 12 saatin ardından iptal edilemez." },
};
export const HEDEF_KITLELER = ["Daha Önce Mağazamdan Sipariş Verenler", "Mağaza Takipçilerim", "Ürünlerimi Sepetine Ekleyenler", "Ürünlerimi Favorileyenler", "Ürünümü Ziyaret Edenler", "İptal/İade Yaşayanlar", "Ortak'ın Belirlediği Akıllı Kitle"];
export const YORUM_GUNLERI = [7, 14, 30];

/** Trendyol'un kabul etmeyeceği bütçe; sorun yoksa null. */
export function kuponSorunu(tur: KuponTuru, katman: Pick<Katman, "tur" | "deger" | "altLimit">, adet: number | null): string | null {
  const kural = KUPON_KURALLARI[tur];
  if (!(katman.deger > 0)) return "İndirimi yazın.";
  if (katman.tur === "yuzde" && !kural.yuzde) return "Bu kuponda yüzde indirim yok.";
  if (katman.tur === "yuzde" && katman.deger > 80) return "Yüzde indirim en fazla 80 olabilir.";
  if (!kural.sinirli) return null;
  if (katman.tur === "tl" && katman.altLimit > 0 && katman.deger >= katman.altLimit) return "Kupon tutarı alt limitten küçük olmalı.";
  return adet !== null && Number.isInteger(adet) && adet >= 10 && adet <= 5000 ? null : "Kupon adedi 10 ile 5.000 arasında olmalı.";
}

/** Rapordaki kupon, panelde kaydedilen bu kupon mu? Yorum kuponunun bitişi panelde tahmindir. */
export function ayniKupon(k: Pick<Promosyon, "ad" | "baslangic" | "bitis" | "katman" | "ayrinti">, s: { tur: KuponTuru; baslangic: string; bitis: string; katman: Katman }): boolean {
  if (kuponAdi(k.ad) !== KUPON_TURLERI[s.tur] || k.baslangic !== s.baslangic || k.katman?.tur !== s.katman.tur || k.katman.deger !== s.katman.deger) return false;
  if (s.tur === "yorum") return true;
  const bitis = k.ayrinti.tekrar?.ilkBitis ?? k.bitis;
  // Gece yarısı biten kupon panelde bir önceki günle durur (K-70).
  return k.katman.altLimit === s.katman.altLimit && (bitis === s.bitis || (s.tur === "urun" && gunEkle(bitis, 1) === s.bitis));
}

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
