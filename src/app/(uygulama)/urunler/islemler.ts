"use server";

import { revalidatePath } from "next/cache";
import { satisFiyati } from "@/lib/fiyat";
import { oturumZorunlu } from "@/lib/oturum";
import { indirilmeleriAl } from "@/lib/trendyol/sablon";
import type { Sonuc } from "../form";

type Taslak = { id: string; model_kodu: string; olusturma: string; varyantlar: { id: string; istisna_fiyat: number | null; olcu: { fiyat: number | null } | null }[] };
const olmadi = (mesaj: string): Sonuc => ({ tamam: false, mesaj });

/** Trendyol'un onayladığı ürünleri içe aktarma olmadan yayında yapar (K-73). Fiyat ve stok, yükleme dosyasına yazılan sistem değerleridir. */
export async function onayla(modeller: string[]): Promise<Sonuc> {
  const { supabase } = await oturumZorunlu();
  if (!Array.isArray(modeller) || !modeller.length) return olmadi("Ürün seçilmedi.");
  const [tasarimlar, stok, indirildi] = await Promise.all([
    supabase.from("tasarimlar").select("id, model_kodu, olusturma, varyantlar(id, istisna_fiyat, olcu:olculer(fiyat))").eq("durum", "taslak").in("model_kodu", modeller.map(String)),
    supabase.from("sabit_bilgiler").select("deger").eq("anahtar", "stok").maybeSingle(),
    indirilmeleriAl(supabase),
  ]);
  if (tasarimlar.error || stok.error || !indirildi) return olmadi("Ürünler okunamadı, tekrar deneyin.");
  const liste = (tasarimlar.data as unknown as Taslak[]).filter((t) => indirildi(t));
  if (!liste.length) return olmadi("Onay bekleyen ürün bulunamadı; sayfayı yenileyin.");

  // Aynı fiyatlı ölçüler tek istekte yazılır.
  const gruplar = new Map<number, string[]>();
  for (const t of liste) for (const v of t.varyantlar) {
    const fiyat = satisFiyati(v);
    if (fiyat === null) return olmadi(`${t.model_kodu}: fiyatı olmayan ölçü var. Hiçbir ürün işaretlenmedi.`);
    gruplar.set(fiyat, [...(gruplar.get(fiyat) ?? []), v.id]);
  }
  const adet = Number(stok.data?.deger);
  const trendyol_stok = Number.isInteger(adet) && adet > 0 ? adet : null;
  const yazilan = await Promise.all([...gruplar].map(([trendyol_fiyat, idler]) => supabase.from("varyantlar").update({ trendyol_fiyat, trendyol_stok }).in("id", idler)));
  const durum = yazilan.some((y) => y.error) ? { error: true } : await supabase.from("tasarimlar").update({ durum: "yayinda" }).eq("durum", "taslak").in("id", liste.map((t) => t.id));
  revalidatePath("/", "layout");
  return durum.error ? olmadi("Kaydedilemedi, tekrar deneyin.") : { tamam: true, mesaj: `${liste.map((t) => t.model_kodu).join(", ")} yayında.` };
}

/** Yanlış işaretlenen onayı geri alır; Trendyol dosyasında görülmüş ürüne dokunmaz. */
export async function onayiGeriAl(model: string): Promise<Sonuc> {
  const { supabase } = await oturumZorunlu();
  const { data, error } = await supabase.from("tasarimlar").select("id, varyantlar(barkod, kaynak)").eq("model_kodu", String(model)).eq("durum", "yayinda").maybeSingle();
  if (error || !data) return olmadi("Ürün bulunamadı.");
  const varyantlar = data.varyantlar as { barkod: string; kaynak: object }[];
  if (varyantlar.some((v) => Object.keys(v.kaynak).length)) return olmadi("Bu ürün Trendyol dosyasında görülmüş; onayı geri alınamaz.");
  const taslak = await supabase.from("tasarimlar").update({ durum: "taslak" }).eq("id", data.id);
  const temiz = taslak.error ? taslak : await supabase.from("varyantlar").update({ trendyol_fiyat: null, trendyol_stok: null }).eq("tasarim_id", data.id);
  const gecmis = temiz.error ? temiz : await supabase.from("fiyat_gecmisi").delete().in("barkod", varyantlar.map((v) => v.barkod));
  revalidatePath("/", "layout");
  return gecmis.error ? olmadi("Tam geri alınamadı; sayfayı yenileyip kontrol edin.") : { tamam: true, mesaj: "Onay geri alındı." };
}
