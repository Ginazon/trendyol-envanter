/** Varyantın satış fiyatı: varsa istisna, yoksa ölçünün fiyatı (K-21). */
export const satisFiyati = (v: { istisna_fiyat: number | null; olcu: { fiyat: number | null } | null }) => v.istisna_fiyat ?? v.olcu?.fiyat ?? null;

export const FIRMALAR = ["TEX", "Aras"] as const;
export type Firma = (typeof FIRMALAR)[number];
/** Oranlar yüzde, tutarlar TL. reklam, adet başına reklam payıdır (K-62). Hedef ve asgari kâr maliyetin yüzdesidir; boşsa henüz karar verilmemiştir. */
export type FiyatAyari = { firma: Firma; hizmet: number; komisyon: number; kdv: number; stopaj: number; iade: number; reklam: number; hedef: number | null; asgari: number | null };
export const varsayilanAyar: FiyatAyari = { firma: "TEX", hizmet: 13.19, komisyon: 21, kdv: 20, stopaj: 1, iade: 0, reklam: 0, hedef: null, asgari: null };

/** Kargo KDV hariç, hizmet bedeli ve fiyat KDV dahildir. Komisyon yüzdedir. */
export type Gider = { maliyet: number; kargo: number; komisyon: number };

// toFixed: 1,005 × 100 = 100,49999 gibi ikilik sayı hatalarını giderir.
const kurus = (n: number) => Math.round(Number((n * 100).toFixed(6))) / 100;

/** Net kârın tek hesabı (K-08, K-14, K-17, K-19). Her kalem kuruşa yuvarlanır, kâr yuvarlanmış kalemlerin farkıdır. */
export function karHesapla(fiyat: number, { maliyet, kargo, komisyon }: Gider, ayar: FiyatAyari) {
  const kdv = 1 + ayar.kdv / 100;
  const netSatis = kurus(fiyat / kdv);
  const komisyonGideri = kurus((fiyat * komisyon) / 100 / kdv);
  const hizmet = kurus(ayar.hizmet / kdv);
  const iadePayi = kurus((kargo * 2 * ayar.iade) / 100);
  const stopaj = kurus((netSatis * ayar.stopaj) / 100);
  const kar = kurus(netSatis - komisyonGideri - kargo - hizmet - maliyet - iadePayi - ayar.reklam);
  return {
    /** komisyonKdvli: Trendyol'un satıştan kestiği tutar; kârdan KDV hariç olan komisyonGideri düşer. */
    netSatis, komisyonGideri, komisyonKdvli: kurus((fiyat * komisyon) / 100), kargo, hizmet, maliyet, iadePayi, reklam: ayar.reklam, kar, stopaj,
    /** Kârın maliyete ve KDV hariç satışa oranı, yüzde. */
    maliyetOrani: maliyet > 0 ? kurus((kar / maliyet) * 100) : null,
    satisOrani: netSatis > 0 ? kurus((kar / netSatis) * 100) : null,
    hesabaGecen: kurus(fiyat - (fiyat * komisyon) / 100 - kargo * kdv - ayar.hizmet - stopaj),
  };
}

/** Kârı en az maliyetin verilen yüzdesi yapan en düşük fiyat; %0 başa baş fiyatıdır. */
export function gerekenFiyat(oran: number, gider: Gider, ayar: FiyatAyari): number | null {
  const pay = (1 - gider.komisyon / 100) / (1 + ayar.kdv / 100);
  if (pay <= 0) return null;
  const hedef = kurus((gider.maliyet * oran) / 100);
  const eksik = hedef - karHesapla(0, gider, ayar).kar;
  // Kalemler ayrı yuvarlandığı için formülün sonucu birkaç kuruş oynayabilir.
  let k = Math.max(0, Math.floor((eksik / pay) * 100) - 3);
  while (karHesapla(k / 100, gider, ayar).kar < hedef) k++;
  return k / 100;
}

/** Mağazadaki yazıma uyan (…9,90) bir üst fiyat. */
export const vitrinFiyati = (n: number) => kurus(Math.ceil(Number(((n - 9.9) / 10).toFixed(6))) * 10 + 9.9);
