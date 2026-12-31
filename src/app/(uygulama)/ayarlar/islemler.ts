"use server";

import { revalidatePath } from "next/cache";
import { FIRMALAR } from "@/lib/fiyat";
import { type TarifeSatiri, tarifeSorunu } from "@/lib/kargo-tarifesi";
import { oturumZorunlu } from "@/lib/oturum";
import { bilinmeyenAlanlar, metinAlanlari } from "@/lib/trendyol/yukleme";
import type { Sonuc } from "../form";

export async function sabitBilgileriKaydet(_onceki: Sonuc, form: FormData): Promise<Sonuc> {
  const { supabase } = await oturumZorunlu();
  const { data, error } = await supabase.from("sabit_bilgiler").select("anahtar, etiket, deger, sira");
  if (error) return { tamam: false, mesaj: "Bilgiler okunamadı, kaydedilmedi." };

  const degisen = data.flatMap((b) => {
    const deger = form.get(b.anahtar);
    return typeof deger === "string" && deger.trim() !== b.deger ? [{ ...b, deger: deger.trim() }] : [];
  });
  if (!degisen.length) return { tamam: true, mesaj: "Değişiklik yok." };
  const kayit = await supabase.from("sabit_bilgiler").upsert(degisen);
  if (kayit.error) return { tamam: false, mesaj: "Kaydedilemedi, tekrar deneyin." };
  revalidatePath("/", "layout");
  return { tamam: true, mesaj: "Kaydedildi." };
}

export async function metinleriKaydet(_onceki: Sonuc, form: FormData): Promise<Sonuc> {
  const { supabase } = await oturumZorunlu();
  const deger = { baslik: String(form.get("baslik") ?? "").trim(), aciklama: String(form.get("aciklama") ?? "").trim() };
  if (!deger.baslik || !deger.aciklama) return { tamam: false, mesaj: "Başlık ve açıklama boş olamaz." };
  const yabanci = [...bilinmeyenAlanlar(deger.baslik, metinAlanlari.baslik), ...bilinmeyenAlanlar(deger.aciklama, metinAlanlari.aciklama)];
  if (yabanci.length) return { tamam: false, mesaj: `Burada kullanılamayan alan: ${yabanci.join(", ")}` };
  const kayit = await supabase.from("ayarlar").upsert({ anahtar: "metin_sablonlari", deger });
  if (kayit.error) return { tamam: false, mesaj: "Kaydedilemedi, tekrar deneyin." };
  revalidatePath("/", "layout");
  return { tamam: true, mesaj: "Kaydedildi. Taslaklardaki başlık ve açıklamalar yeni şablona geçti." };
}

/** PDF'ten okunan tarifeyi eskisinin yerine yazar (K-66). */
export async function tarifeKaydet(gecerlilik: string, satirlar: TarifeSatiri[]): Promise<Sonuc> {
  const { supabase } = await oturumZorunlu();
  const red = (mesaj: string): Sonuc => ({ tamam: false, mesaj: `${mesaj} Eski tarife geçerli.` });
  if (!/^\d{4}-\d{2}-\d{2}$/.test(gecerlilik) || Number.isNaN(Date.parse(gecerlilik))) return red("Geçerlilik tarihini seçin.");
  if (!Array.isArray(satirlar) || satirlar.length > 5000 || !satirlar.every((s) => FIRMALAR.includes(s.firma) && Number.isInteger(s.desi) && s.desi <= 5000 && Number.isFinite(s.ucret) && s.ucret < 1_000_000)) return red("Tarife okunamadı.");
  const sorun = tarifeSorunu(satirlar);
  if (sorun) return red(sorun);
  const { error } = await supabase.from("kargo_tarifesi").upsert(satirlar.map(({ firma, desi, ucret }) => ({ firma, desi, ucret, gecerlilik })));
  if (error) return red("Bağlantı hatası, tekrar deneyin.");
  revalidatePath("/", "layout");
  // Yeni listede olmayan desiler eski fiyatla kalmasın.
  for (const firma of FIRMALAR) {
    const temizlik = await supabase.from("kargo_tarifesi").delete().eq("firma", firma).gt("desi", Math.max(...satirlar.filter((s) => s.firma === firma).map((s) => s.desi)));
    if (temizlik.error) return { tamam: false, mesaj: "Yeni tarife kaydedildi ama listede artık olmayan eski desiler silinemedi; tekrar kaydedin." };
  }
  return { tamam: true, mesaj: "Yeni tarife kaydedildi. Fiyat ve kâr sayfasında hedefin altına düşen ölçülere bakın." };
}
