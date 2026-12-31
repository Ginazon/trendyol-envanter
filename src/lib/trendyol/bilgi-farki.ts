export type Bilgi = { baslik: string; aciklama: string; gorseller: string[] };

/** Kaydedilmiş ama Trendyol'a gönderilmemiş değişiklik. Yalnızca değişen alanlar tutulur; görsel anahtarı sıra numarasıdır (K-60). */
export type BilgiFarki = { baslik?: string; aciklama?: string; gorseller?: Record<string, string> };

export function bilgiFarki(eski: Bilgi, yeni: Bilgi): BilgiFarki | null {
  const gorseller = Object.fromEntries(yeni.gorseller.flatMap((g, i) => (g !== eski.gorseller[i] ? [[String(i), g]] : [])));
  const fark = {
    ...(yeni.baslik !== eski.baslik && { baslik: yeni.baslik }),
    ...(yeni.aciklama !== eski.aciklama && { aciklama: yeni.aciklama }),
    ...(Object.keys(gorseller).length && { gorseller }),
  };
  return Object.keys(fark).length ? fark : null;
}

export const farkUygula = <T extends Bilgi>(eski: T, fark: BilgiFarki | undefined): T => ({
  ...eski,
  baslik: fark?.baslik ?? eski.baslik,
  aciklama: fark?.aciklama ?? eski.aciklama,
  gorseller: eski.gorseller.map((g, i) => fark?.gorseller?.[i] ?? g),
});

/** Formdan veya istekten gelen bilgiyi düz metne indirir. */
export function bilgiOku(eski: Bilgi, ham: { baslik?: unknown; aciklama?: unknown; gorseller?: unknown }): Bilgi {
  const metin = (x: unknown) => (typeof x === "string" ? x.replace(/\s+/g, " ").trim() : "");
  const gorseller = Array.isArray(ham.gorseller) ? ham.gorseller : [];
  return { baslik: metin(ham.baslik), aciklama: metin(ham.aciklama), gorseller: eski.gorseller.map((_, i) => metin(gorseller[i])) };
}
