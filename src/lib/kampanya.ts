import type { OlcuVerisi } from "./fiyat-verisi.ts";
import type { KuponRaporu } from "./kupon.ts";
import { type FiyatAyari, type Gider, karHesapla } from "./fiyat.ts";

/** Fiyatın üstüne binen tek indirim. altLimit: "500 TL üzerine 50 TL"deki 500; yoksa 0. */
export type Katman = { tur: "yuzde" | "tl"; deger: number; altLimit: number; trendyolPayi: number; /** Yüzde indirimde kuponun en çok indireceği tutar. */ enCok?: number | null };
export type Karar = "bekliyor" | "katildi" | "katilmadi";
export type PromosyonUrunu = { barkod: string; fiyat: number; musteri: number };
/** Kuponda boş ürün listesi "bütün ürünler" demektir. */
export type Promosyon = {
  id: string; tur: "kampanya" | "kupon" | "teklif"; ad: string; trendyol_id: string | null; karar: Karar; baslangic: string; bitis: string;
  katman: Katman | null; ayrinti: { /** Son gün gün sonundan önce bitiyorsa saati ("18:00"). */ bitisSaati?: string | null; /** Takipçi kuponu süresi dolunca yeniden açılır; bitis o zaman tekrarın bitişidir. */ tekrar?: { ilkBitis: string } | null; adet?: number | null; plus?: boolean; kapsam?: string; komisyon?: number; raporAnahtari?: string; raporZamani?: string; rapor?: KuponRaporu }; urunler: PromosyonUrunu[];
};

const GUN = 86_400_000;
/** Yasal referans: indirimin başlangıcından önceki on günün en düşük fiyatı (K-56). */
export const REFERANS_GUN = 10;
const gunBasi = (tarih: string) => Date.parse(`${tarih}T00:00:00+03:00`);

/** Limitin altındaki üründe indirim sepete paylaşılır; ürüne düşebilecek en yüksek pay alınır. */
const indirimTutari = (fiyat: number, kalan: number, k: Katman) =>
  Math.min(kalan, k.tur === "yuzde" ? Math.min((kalan * k.deger) / 100, k.enCok || Infinity) : k.altLimit > fiyat ? (fiyat * k.deger) / k.altLimit : k.deger);

/** İndirimler sırayla düşülür. satici: Trendyol'un karşıladığı pay geri eklendikten sonra satıcıya sayılan tutar. */
export function indirimUygula(fiyat: number, katmanlar: Katman[]) {
  let musteri = fiyat;
  let satici = fiyat;
  for (const k of katmanlar) {
    const tutar = indirimTutari(fiyat, musteri, k);
    musteri -= tutar;
    satici -= tutar * (1 - k.trendyolPayi / 100);
  }
  return { musteri, satici };
}

export function teklifHesapla(fiyat: number, gider: Gider, katmanlar: Katman[], ayar: FiyatAyari) {
  const { musteri, satici } = indirimUygula(fiyat, katmanlar);
  // Komisyon, satıcının karşıladığı indirim düşüldükten sonraki tutardan hesaplanır.
  const hesap = karHesapla(satici, gider, ayar);
  const oran = hesap.maliyetOrani ?? 0;
  const sonuc = hesap.kar < 0 ? "zarar" : ayar.asgari !== null && oran < ayar.asgari ? "asgari" : ayar.hedef !== null && oran < ayar.hedef ? "hedef" : "uygun";
  return { musteri, satici, sonuc: sonuc as "zarar" | "asgari" | "hedef" | "uygun", ...hesap };
}

export type FiyatKaydi = { fiyat: number; zaman: string };

/** Başlangıçtan önceki on günün en düşük fiyatı. Kayıtlar o on günün tamamını kapsamıyorsa tam = false. */
export function referansFiyat(kayitlar: FiyatKaydi[], baslangic: string): { fiyat: number; tam: boolean } | null {
  const bitis = gunBasi(baslangic);
  const ilk = bitis - REFERANS_GUN * GUN;
  const sirali = kayitlar.map((k) => ({ fiyat: k.fiyat, zaman: Date.parse(k.zaman) })).filter((k) => k.zaman < bitis).toSorted((a, b) => a.zaman - b.zaman);
  // Pencere açılırken geçerli olan fiyat da sayılır.
  const onceki = sirali.findLastIndex((k) => k.zaman <= ilk);
  const penceredeki = sirali.slice(Math.max(0, onceki));
  return penceredeki.length ? { fiyat: Math.min(...penceredeki.map((k) => k.fiyat)), tam: onceki >= 0 } : null;
}

/** Bu tarihte biten indirimin fiyatının on günlük pencereden çıktığı ilk gün. */
export const temizTarih = (bitis: string) => new Date(Date.parse(`${bitis}T00:00:00Z`) + (REFERANS_GUN + 1) * GUN).toISOString().slice(0, 10);

/** Ölçünün maliyeti ve kargosu; eksikse null. */
export function giderBul(o: OlcuVerisi, komisyon: number, ayar: FiyatAyari): Gider | null {
  const kargo = o.istisna.kargo ?? o.tarife[ayar.firma];
  return o.maliyet === null || kargo === null ? null : { maliyet: o.maliyet, kargo, komisyon };
}

export const gunEkle = (tarih: string, n: number) => new Date(Date.parse(`${tarih}T00:00:00Z`) + n * GUN).toISOString().slice(0, 10);
/** Süresiz tekrarlanan kuponun bitişi. */
export const SURESIZ = "2099-12-31";

export const saatMi = (s: unknown): s is string => typeof s === "string" && /^([01]\d|2[0-3]):[0-5]\d$/.test(s);

/** Trendyol'daki bitiş anından son geçerli gün. 00:00'da biten kampanyanın son günü bir önceki gündür (K-70). */
export function bitisCoz(tarih: string, saat: string): { bitis: string; bitisSaati: string | null } {
  if (saat === "00:00" && gunMu(tarih)) return { bitis: new Date(Date.parse(`${tarih}T00:00:00Z`) - GUN).toISOString().slice(0, 10), bitisSaati: null };
  return { bitis: tarih, bitisSaati: gunMu(tarih) && saatMi(saat) && saat !== "23:59" ? saat : null };
}

/** simdi: "2027-01-01T14:30", Türkiye saati. */
export const bittiMi = (p: Pick<Promosyon, "bitis" | "ayrinti">, simdi: string) => `${p.bitis}T${p.ayrinti.bitisSaati ?? "24:00"}` <= simdi;

type Aralik = { baslangic: string; bitis: string };
export const cakisir = (a: Aralik, b: Aralik) => a.baslangic <= b.bitis && b.baslangic <= a.bitis;

/** Fiyat kaydındaki, katılınan kampanyalardaki ve açılan kuponlardaki en düşük fiyat (K-56, K-67). Kupon, aynı günlerdeki kampanya fiyatından da düşülür. */
export function yasalReferans(gecmis: FiyatKaydi[], promosyonlar: Promosyon[], barkod: string, baslangic: string): { fiyat: number; tam: boolean; kampanya: string | null } | null {
  const gun = (fark: number) => new Date(Date.parse(`${baslangic}T00:00:00Z`) + fark * GUN).toISOString().slice(0, 10);
  const pencere = { baslangic: gun(-REFERANS_GUN), bitis: gun(-1) };
  let sonuc: ReturnType<typeof yasalReferans> = null;
  const kayit = referansFiyat(gecmis, baslangic);
  const gecerli = promosyonlar.filter((p) => p.karar === "katildi" && cakisir(p, pencere));
  const kuponlar = gecerli.filter((p) => p.tur === "kupon" && p.katman && (!p.urunler.length || p.urunler.some((u) => u.barkod === barkod)));
  const ekle = (fiyat: number, kampanya: string | null, aralik: Aralik) => {
    if (!sonuc || fiyat < sonuc.fiyat) sonuc = { fiyat, tam: kayit?.tam ?? false, kampanya };
    for (const k of kuponlar) {
      if (!cakisir(k, aralik)) continue;
      const indirimli = Math.round(indirimUygula(fiyat, [k.katman!]).musteri * 100) / 100;
      if (indirimli < sonuc.fiyat) sonuc = { fiyat: indirimli, tam: sonuc.tam, kampanya: [kampanya, k.ad].filter(Boolean).join(" + ") };
    }
  };
  if (kayit) ekle(kayit.fiyat, null, pencere);
  for (const p of gecerli) {
    if (p.tur === "kupon") continue;
    // Kupon, kampanyanın on günlük pencereye düşen günleriyle çakışmalıdır.
    const aralik = { baslangic: p.baslangic > pencere.baslangic ? p.baslangic : pencere.baslangic, bitis: p.bitis < pencere.bitis ? p.bitis : pencere.bitis };
    for (const u of p.urunler) if (u.barkod === barkod) ekle(u.musteri, p.ad, aralik);
  }
  return sonuc;
}

export type Etiket = { id: string; tur: Promosyon["tur"]; ad: string; bitis: string; bitisSaati: string | null; baslangic: string; basladi: boolean; /** Ürünün kaç barkodu kapsanıyor. */ barkod: number };
/** Rapordan gelen "Belirli Ürünler" kuponunun hangi ürünlerde olduğu bilinmez. */
export const kapsamBelirsiz = (p: Pick<Promosyon, "tur" | "urunler" | "ayrinti">) => p.tur === "kupon" && !p.urunler.length && /belirli|seçili/i.test(p.ayrinti.kapsam ?? "");

/**
 * Tasarımın süren ve başlayacak indirimleri ile normal fiyatının yeniden önceki fiyat sayılacağı gün (K-72, K-75).
 * Süren ve biten indirimlerin en geç temizleneni alınır; yasal hesapla aynı kayıtlara bakar.
 */
export function indirimDurumu(barkodlar: string[], promosyonlar: Promosyon[], simdi: string): { etiketler: Etiket[]; dinlenme: string | null } {
  const bugun = simdi.slice(0, 10);
  const say = (p: Promosyon) => (p.tur === "kupon" && !p.urunler.length ? barkodlar.length : p.urunler.filter((u) => barkodlar.includes(u.barkod)).length);
  const ilgili = promosyonlar.flatMap((p) => (p.karar === "katildi" && say(p) ? [p] : []));
  const etiketler = ilgili.filter((p) => !bittiMi(p, simdi) && !kapsamBelirsiz(p)).map((p) => ({
    id: p.id, tur: p.tur, ad: p.ad, bitis: p.bitis, bitisSaati: p.ayrinti.bitisSaati ?? null, baslangic: p.baslangic, basladi: p.baslangic <= bugun, barkod: say(p),
  }));
  const temiz = ilgili.filter((p) => p.baslangic <= bugun).map((p) => temizTarih(p.bitis)).filter((t) => t > bugun).toSorted().at(-1) ?? null;
  return { etiketler, dinlenme: temiz };
}

/**
 * Tek ürün alan müşterinin şu an ödeyeceği fiyat (K-76). satis: süren kampanya ve teklifle, yoksa normal fiyat.
 * kuponlu: en çok indiren kuponla; kupon yoksa veya fiyat alt limite ulaşmıyorsa null.
 */
export function guncelFiyat(barkod: string, fiyat: number, promosyonlar: Promosyon[], simdi: string): { satis: number; kuponlu: number | null } {
  const suren = promosyonlar.filter((p) => p.karar === "katildi" && p.baslangic <= simdi.slice(0, 10) && !bittiMi(p, simdi));
  const satis = Math.min(fiyat, ...suren.filter((p) => p.tur !== "kupon").flatMap((p) => p.urunler.filter((u) => u.barkod === barkod).map((u) => u.musteri)));
  const kuponlu = suren
    .filter((p) => p.tur === "kupon" && p.katman && p.katman.altLimit <= satis && !kapsamBelirsiz(p) && (!p.urunler.length || p.urunler.some((u) => u.barkod === barkod)))
    .map((p) => Math.round(indirimUygula(satis, [p.katman!]).musteri * 100) / 100);
  return { satis, kuponlu: kuponlu.length ? Math.min(...kuponlu) : null };
}

type Binen = Pick<Promosyon, "tur" | "ad" | "katman">;
/** Aynı türden tek indirim, farklı türler birlikte uygulanır: sepet kampanyası, Plus kampanyası, kupon. En pahalı bileşim döner. */
export function enKotuKatmanlar(fiyat: number, binenler: Binen[]): Katman[] {
  const grup = (b: Binen) => (b.tur === "kupon" ? 2 : /\bplus\b/i.test(b.ad) ? 1 : 0);
  const yuk = (k: Katman) => fiyat - indirimUygula(fiyat, [k]).satici;
  return [0, 1, 2].flatMap((g) => {
    const katmanlar = binenler.flatMap((b) => (b.katman && grup(b) === g ? [b.katman] : []));
    return katmanlar.length ? [katmanlar.reduce((a, b) => (yuk(b) > yuk(a) ? b : a))] : [];
  });
}

/** Kampanya adındaki indirimi okur: "500 TL Üzerine 50 TL İndirim! - %40 Trendyol Karşılamalı". Okunamazsa indirim 0'dır, kullanıcı yazar. */
export function kampanyaAdiOku(ad: string): Katman {
  const sayi = (s: string | undefined) => Number((s ?? "0").replaceAll(".", "").replace(",", "."));
  const payli = /(?:%\s*(\d+)|(\d+)\s*%)\s*Trendyol\s+Karşılamalı/i;
  const pay = ad.match(payli);
  const kalan = ad.replace(payli, "");
  const trendyolPayi = sayi(pay?.[1] ?? pay?.[2]);
  const tl = kalan.match(/([\d.]+)\s*TL\s+(?:ve\s+)?üzer\S*(?:\s+\S+)?\s+([\d.]+)\s*TL/i) ?? kalan.match(/([\d.]+)\s*TL['’]?ye\s+([\d.]+)\s*TL/i);
  if (tl) return { tur: "tl", deger: sayi(tl[2]), altLimit: sayi(tl[1]), trendyolPayi };
  const yuzde = kalan.match(/%\s*(\d+(?:,\d+)?)|(\d+(?:,\d+)?)\s*%/);
  return { tur: "yuzde", deger: sayi(yuzde?.[1] ?? yuzde?.[2]), altLimit: 0, trendyolPayi };
}

export const katmanGecerli = (k: Katman) =>
  [k.deger, k.altLimit, k.trendyolPayi, k.enCok ?? 0].every((n) => Number.isFinite(n) && n >= 0) && k.trendyolPayi <= 100 && k.deger > 0 && (k.tur === "tl" ? !k.altLimit || k.deger < k.altLimit : k.tur === "yuzde" && k.deger < 100);
const gunMu = (s: unknown) => typeof s === "string" && /^\d{4}-\d{2}-\d{2}$/.test(s) && !Number.isNaN(Date.parse(s));
export const aralikGecerli = (a: Aralik) => gunMu(a.baslangic) && gunMu(a.bitis) && a.baslangic <= a.bitis;
