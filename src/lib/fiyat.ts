/** Varyantın satış fiyatı: varsa istisna, yoksa ölçünün fiyatı (K-21). */
export const satisFiyati = (v: { istisna_fiyat: number | null; olcu: { fiyat: number | null } | null }) => v.istisna_fiyat ?? v.olcu?.fiyat ?? null;
