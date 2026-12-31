import "server-only";
import { readFile } from "node:fs/promises";
import path from "node:path";
import { desi } from "../desi";
import type { sunucuIstemcisi } from "../supabase/sunucu";
import { type Bilgi, type BilgiModeli, urunBilgiOku, urunDosyasiKur } from "./urun-bilgi";

type Satir = Record<string, string | number>;
type Kaynak = { urun_listesi?: Satir; stok_fiyat?: Satir };
type Kayit = { id: string; model_kodu: string; gorseller: string[]; varyantlar: { id: string; barkod: string; guncelleme: string; kaynak: Kaynak; olcu: { yukseklik: number; en: number } | null }[] };
export type BilgiSatiri = Bilgi & Pick<BilgiModeli, "model"> & { varyant: number; desiFarki: number };

let sablon: Promise<Uint8Array> | undefined;
/** Trendyol'un "Ürünleriniz" dosyasının boş hali (K-59). */
const sablonAl = () => (sablon ??= readFile(path.join(process.cwd(), "src/lib/trendyol/sablon/urun-bilgi.xlsx")).then((b) => new Uint8Array(b)));

/** Yayındaki kanvas ürünlerin son bilinen Trendyol bilgileri ve bunlardan kurulan dosya. */
export async function bilgiVerisi(supabase: Awaited<ReturnType<typeof sunucuIstemcisi>>) {
  const [tasarimlar, paket, bos] = await Promise.all([
    supabase.from("tasarimlar").select("id, model_kodu, gorseller, varyantlar(id, barkod, guncelleme, kaynak, olcu:olculer(yukseklik, en))").neq("durum", "beklemede").order("model_kodu"),
    supabase.from("ayarlar").select("deger").eq("anahtar", "paket_kalinligi_cm").maybeSingle(),
    sablonAl(),
  ]);
  if (tasarimlar.error || paket.error) return null;
  const kayitlar = tasarimlar.data as unknown as Kayit[];
  // Taslakların Trendyol satırı yoktur; ilk içe aktarmada gelir.
  const varyantlar = kayitlar.flatMap((k) => k.varyantlar.filter((v) => v.kaynak.urun_listesi));
  const dosya = urunDosyasiKur(bos, varyantlar.map((v) => v.kaynak.urun_listesi!));
  const modeller = urunBilgiOku(dosya);
  const kalinlik = Number(paket.data?.deger ?? 5);
  const desiler = new Map(varyantlar.flatMap((v) => (v.olcu ? [[v.barkod, desi(v.olcu.yukseklik, v.olcu.en, kalinlik)] as const] : [])));
  const liste = modeller.map(({ satirlar, ...m }): BilgiSatiri => ({ ...m, varyant: satirlar.length, desiFarki: satirlar.filter((s) => (desiler.get(s.barkod) ?? s.desi) !== s.desi).length }));
  return { kayitlar, varyantlar, dosya, modeller, desiler, liste, tarih: varyantlar.map((v) => v.guncelleme).toSorted()[0] ?? null };
}
