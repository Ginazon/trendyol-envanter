"use server";

import { revalidatePath } from "next/cache";
import { oturumZorunlu } from "@/lib/oturum";
import { type Bilgi, bilgiFarki, bilgiOku } from "@/lib/trendyol/bilgi-farki";
import { BEKLEYEN, bilgiVerisi } from "@/lib/trendyol/bilgi-verisi";
import { bilgiSorunu } from "@/lib/trendyol/urun-bilgi";
import type { Sonuc } from "../../form";

/** Değişiklikleri Trendyol'a gönderilmek üzere biriktirir; aslına dönen ürün listeden çıkar. */
export async function bilgileriKaydet(degisimler: (Bilgi & { model: string })[]): Promise<Sonuc> {
  const { supabase } = await oturumZorunlu();
  const red = (mesaj: string): Sonuc => ({ tamam: false, mesaj: `${mesaj} Kaydedilmedi.` });
  const veri = await bilgiVerisi(supabase);
  if (!veri) return red("Ürünler okunamadı.");
  const bekleyenler = { ...veri.bekleyenler };
  for (const x of Array.isArray(degisimler) ? degisimler : []) {
    const eski = veri.modeller.find((m) => m.model === x?.model);
    if (!eski) return red("Ürün bulunamadı; sayfayı yenileyin.");
    const yeni = bilgiOku(eski, x);
    const sorun = bilgiSorunu(eski, yeni);
    if (sorun) return red(`${eski.model}: ${sorun}.`);
    const fark = bilgiFarki(eski, yeni);
    if (fark) bekleyenler[eski.model] = fark;
    else delete bekleyenler[eski.model];
  }
  const { error } = await supabase.from("ayarlar").upsert({ anahtar: BEKLEYEN, deger: bekleyenler });
  if (error) return red("Bağlantı hatası, tekrar deneyin.");
  revalidatePath("/guncelle/bilgi");
  const n = Object.keys(bekleyenler).length;
  return { tamam: true, mesaj: n ? `Kaydedildi. ${n} ürün Trendyol'a gönderilmeyi bekliyor.` : "Kaydedildi. Bekleyen değişiklik yok." };
}
