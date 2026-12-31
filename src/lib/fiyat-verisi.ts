import "server-only";
import { desi } from "./desi";
import { type Firma, type FiyatAyari, varsayilanAyar } from "./fiyat";
import type { sunucuIstemcisi } from "./supabase/sunucu";

/** Ölçünün tarifeden ve genel ayardan farklı, elle girilmiş kargosu ve komisyonu. */
export type Istisna = { kargo: number | null; komisyon: number | null };
export type OlcuVerisi = { id: string; seri: string; yukseklik: number; en: number; maliyet: number | null; fiyat: number | null; desi: number; tarife: Record<Firma, number | null>; istisna: Istisna };

type Istemci = Awaited<ReturnType<typeof sunucuIstemcisi>>;
type Seri = { ad: string; olculer: { id: string; yukseklik: number; en: number; maliyet: number | null; fiyat: number | null }[] };

/** Kâr hesabının girdileri: genel ayar ve ölçü başına maliyet, desi, kargo tarifesi, istisnalar. */
export async function fiyatVerisi(supabase: Istemci): Promise<{ ayar: FiyatAyari; olculer: OlcuVerisi[] } | null> {
  const [seriler, ayarlar] = await Promise.all([
    supabase.from("seriler").select("ad, olculer(id, yukseklik, en, maliyet, fiyat)").order("sira").order("yukseklik", { referencedTable: "olculer" }),
    supabase.from("ayarlar").select("anahtar, deger").in("anahtar", ["fiyat_ayarlari", "olcu_istisnalari", "paket_kalinligi_cm"]),
  ]);
  if (seriler.error || ayarlar.error) return null;
  const a = Object.fromEntries(ayarlar.data.map((x) => [x.anahtar, x.deger]));
  const istisnalar: Record<string, Istisna> = a.olcu_istisnalari ?? {};
  const olculer = (seriler.data as Seri[]).flatMap((s) => s.olculer.map((o) => ({ ...o, seri: s.ad, desi: desi(o.yukseklik, o.en, Number(a.paket_kalinligi_cm ?? 5)) })));

  const tarife = olculer.length ? await supabase.from("kargo_tarifesi").select("firma, desi, ucret").in("desi", [...new Set(olculer.map((o) => o.desi))]) : { data: [], error: null };
  if (tarife.error) return null;
  const ucret = (firma: Firma, d: number) => tarife.data.find((t) => t.firma === firma && t.desi === d)?.ucret ?? null;
  return {
    ayar: { ...varsayilanAyar, ...a.fiyat_ayarlari },
    olculer: olculer.map((o) => ({ ...o, tarife: { TEX: ucret("TEX", o.desi), Aras: ucret("Aras", o.desi) }, istisna: istisnalar[o.id] ?? { kargo: null, komisyon: null } })),
  };
}
