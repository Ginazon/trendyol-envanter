import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { yonlu } from "../mockup/yerlesim";
import type { sunucuIstemcisi } from "../supabase/sunucu";
import { type Ortam, type Sablon, sablonOku, varsayilanMetinler, type YeniTasarim } from "./yukleme";

let sablon: Promise<Sablon> | undefined;

/** Trendyol'un boş kanvas şablonu (K-43); sunucu açık kaldıkça bir kez okunur. */
export const sablonAl = () =>
  (sablon ??= readFile(path.join(process.cwd(), "src/lib/trendyol/sablon/kanvas-yukleme.xlsx")).then((b) => sablonOku(new Uint8Array(b))));

type Istemci = Awaited<ReturnType<typeof sunucuIstemcisi>>;

/** Yükleme dosyasının ortak bilgileri: şablon, sabit bilgiler, metin şablonları. */
export async function ortamAl(supabase: Istemci): Promise<Ortam | null> {
  const [s, sabit, ayarlar] = await Promise.all([
    sablonAl(),
    supabase.from("sabit_bilgiler").select("anahtar, deger"),
    supabase.from("ayarlar").select("anahtar, deger").in("anahtar", ["metin_sablonlari", "paket_kalinligi_cm"]),
  ]);
  if (sabit.error || ayarlar.error) return null;
  const ayar = Object.fromEntries(ayarlar.data.map((a) => [a.anahtar, a.deger]));
  return {
    sablon: s,
    sabit: Object.fromEntries(sabit.data.map((b) => [b.anahtar, b.deger])),
    metinler: { ...varsayilanMetinler, ...ayar.metin_sablonlari },
    paketKalinligi: Number(ayar.paket_kalinligi_cm ?? 5),
  };
}

export type Taslak = YeniTasarim & { id: string; seri_id: string | null; dikey: boolean | null; olusturma: string; /** Yükleme dosyasının son indirildiği an; indirilmediyse null. */ indirildi: string | null };

/** Taslağın yükleme dosyasının son indirildiği anı bulan işlev; geçmiş okunamazsa null. */
export async function indirilmeleriAl(supabase: Istemci) {
  const { data, error } = await supabase.from("dosya_gecmisi").select("zaman, ozet").eq("tur", "yeni_urun").order("zaman", { ascending: false }).limit(500);
  if (error) return null;
  // Silinip aynı kodla yeniden eklenen tasarım eski dosyadan sayılmaz.
  return (t: { model_kodu: string; olusturma: string }): string | null => data.find((g) => g.ozet?.modeller?.includes(t.model_kodu) && Date.parse(g.zaman) > Date.parse(t.olusturma))?.zaman ?? null;
}

/** Henüz Trendyol'a çıkmamış tasarımlar, ölçüleri küçükten büyüğe. */
export async function taslaklariAl(supabase: Istemci): Promise<Taslak[] | null> {
  const [{ data, error }, indirildi] = await Promise.all([
    supabase
    .from("tasarimlar")
    .select("id, olusturma, model_kodu, ad, seri_id, dikey, tema, renk, baslik, aciklama, gorseller, varyantlar(barkod, istisna_fiyat, olcu:olculer(yukseklik, en, fiyat))")
    .eq("durum", "taslak")
    .order("olusturma", { ascending: false }),
    indirilmeleriAl(supabase),
  ]);
  if (error || !indirildi) return null;
  const taslaklar = data as unknown as Taslak[];
  return taslaklar.map((t) => ({ ...t, indirildi: indirildi(t), varyantlar: t.varyantlar.map((v) => ({ ...v, olcu: v.olcu && yonlu(v.olcu, t.dikey) })).toSorted((a, b) => (a.olcu?.en ?? 0) - (b.olcu?.en ?? 0)) }));
}
