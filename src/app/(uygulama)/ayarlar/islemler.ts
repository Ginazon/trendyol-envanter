"use server";

import { revalidatePath } from "next/cache";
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
