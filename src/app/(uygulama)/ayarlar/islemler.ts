"use server";

import { revalidatePath } from "next/cache";
import { oturumZorunlu } from "@/lib/oturum";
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
  revalidatePath("/ayarlar");
  return { tamam: true, mesaj: "Kaydedildi." };
}
