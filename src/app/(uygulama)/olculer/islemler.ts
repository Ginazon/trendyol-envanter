"use server";

import { revalidatePath } from "next/cache";
import { oturumZorunlu } from "@/lib/oturum";
import { sayiOku } from "@/lib/sayi";
import type { Sonuc } from "../form";

export async function olculeriKaydet(_onceki: Sonuc, form: FormData): Promise<Sonuc> {
  const { supabase } = await oturumZorunlu();
  const idler = form.getAll("id").map(String);
  const maliyetler = form.getAll("maliyet").map((d) => sayiOku(String(d)));
  const fiyatlar = form.getAll("fiyat").map((d) => sayiOku(String(d)));

  const { data: mevcut, error } = await supabase.from("olculer").select("id, seri_id, yukseklik, en, maliyet, fiyat").in("id", idler);
  if (error) return { tamam: false, mesaj: "Ölçüler okunamadı, kaydedilmedi." };

  const degisen = [];
  for (const o of mevcut) {
    const i = idler.indexOf(o.id);
    const maliyet = maliyetler[i];
    const fiyat = fiyatlar[i];
    if (maliyet === undefined || fiyat === undefined) {
      return { tamam: false, mesaj: `${o.yukseklik} × ${o.en}: sayı okunamadı, kaydedilmedi. Örnek yazım: 1.239,90` };
    }
    if (maliyet !== o.maliyet || fiyat !== o.fiyat) degisen.push({ ...o, maliyet, fiyat });
  }
  if (!degisen.length) return { tamam: true, mesaj: "Değişiklik yok." };

  const kayit = await supabase.from("olculer").upsert(degisen);
  if (kayit.error) return { tamam: false, mesaj: "Kaydedilemedi, tekrar deneyin." };
  revalidatePath("/", "layout");
  return { tamam: true, mesaj: `${degisen.length} ölçü kaydedildi.` };
}
