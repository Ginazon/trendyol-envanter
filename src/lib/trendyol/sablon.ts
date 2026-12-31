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

export type Taslak = YeniTasarim & { id: string; seri_id: string | null; dikey: boolean | null };

/** Henüz Trendyol'a çıkmamış tasarımlar, ölçüleri küçükten büyüğe. */
export async function taslaklariAl(supabase: Istemci): Promise<Taslak[] | null> {
  const { data, error } = await supabase
    .from("tasarimlar")
    .select("id, model_kodu, ad, seri_id, dikey, tema, renk, baslik, aciklama, gorseller, varyantlar(barkod, istisna_fiyat, olcu:olculer(yukseklik, en, fiyat))")
    .eq("durum", "taslak")
    .order("olusturma", { ascending: false });
  if (error) return null;
  const taslaklar = data as unknown as Taslak[];
  return taslaklar.map((t) => ({ ...t, varyantlar: t.varyantlar.map((v) => ({ ...v, olcu: v.olcu && yonlu(v.olcu, t.dikey) })).toSorted((a, b) => (a.olcu?.en ?? 0) - (b.olcu?.en ?? 0)) }));
}
