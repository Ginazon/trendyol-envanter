import "server-only";
import { fiyatVerisi } from "./fiyat-verisi";
import type { FiyatKaydi, Promosyon } from "./kampanya";
import { kuponAdi } from "./kupon";
import type { sunucuIstemcisi } from "./supabase/sunucu";

export type Varyant = { barkod: string; fiyat: number | null; komisyon: number | null; gecmis: FiyatKaydi[] };
/** varyantlar ölçü numarasına göredir. */
export type Urun = { model: string; ad: string; varyantlar: Record<string, Varyant> };

/** Türkiye saatiyle şu an: "2027-01-01T14:30". */
export const simdiAl = () => new Date().toLocaleString("sv-SE", { timeZone: "Europe/Istanbul" }).replace(" ", "T").slice(0, 16);

type Istemci = Awaited<ReturnType<typeof sunucuIstemcisi>>;
type Satir = { model_kodu: string; ad: string; varyantlar: { barkod: string; olcu_id: string | null; istisna_fiyat: number | null; trendyol_komisyon: number | null }[] };

export const PROMOSYON_ALANLARI = "id, tur, ad, trendyol_id, karar, baslangic, bitis, katman, ayrinti, urunler";

/** Kampanya ekranlarının ortak girdisi: kâr ayarları, yayındaki ürünler, fiyat geçmişi ve kampanya kayıtları. */
export async function kampanyaVerisi(supabase: Istemci) {
  const [veri, tasarimlar, promosyonlar] = await Promise.all([
    fiyatVerisi(supabase),
    supabase.from("tasarimlar").select("model_kodu, ad, varyantlar(barkod, olcu_id, istisna_fiyat, trendyol_komisyon)").in("durum", ["yayinda", "yeniden_listelenecek"]).order("model_kodu"),
    supabase.from("promosyonlar").select(PROMOSYON_ALANLARI).order("baslangic", { ascending: false }).limit(500),
  ]);
  if (!veri || tasarimlar.error) return null;
  const satirlar = tasarimlar.data as unknown as Satir[];
  const gecmis: Record<string, FiyatKaydi[]> = {};
  let gecmisVar = true;
  // Sunucu bir istekte en çok 1000 satır verir; barkodlar parça parça sorulur.
  const barkodlar = satirlar.flatMap((t) => t.varyantlar.map((v) => v.barkod));
  for (let i = 0; i < barkodlar.length && gecmisVar; i += 100) {
    const { data, error } = await supabase.from("fiyat_gecmisi").select("barkod, fiyat, zaman").in("barkod", barkodlar.slice(i, i + 100)).order("zaman", { ascending: false }).limit(1000);
    if (error) gecmisVar = false;
    data?.forEach((g) => (gecmis[g.barkod] ??= []).push({ fiyat: g.fiyat, zaman: g.zaman }));
  }
  const urunler: Urun[] = satirlar.map((t) => ({
    model: t.model_kodu,
    ad: t.ad,
    varyantlar: Object.fromEntries(t.varyantlar.flatMap((v) => (v.olcu_id ? [[v.olcu_id, { barkod: v.barkod, fiyat: v.istisna_fiyat, komisyon: v.trendyol_komisyon, gecmis: gecmis[v.barkod] ?? [] }]] : []))),
  }));
  return {
    ...veri,
    urunler,
    promosyonlar: ((promosyonlar.data ?? []) as Promosyon[]).map((p) => ({ ...p, ad: kuponAdi(p.ad) })),
    eksik: [...(gecmisVar ? [] : ["fiyat geçmişi (0005)"]), ...(promosyonlar.error ? ["kampanya kayıtları (0006)"] : [])],
    simdi: simdiAl(),
    bugun: new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" }),
  };
}
