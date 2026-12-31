"use server";

import { revalidatePath } from "next/cache";
import { FIRMALAR, type FiyatAyari } from "@/lib/fiyat";
import type { Istisna } from "@/lib/fiyat-verisi";
import { oturumZorunlu } from "@/lib/oturum";
import { sayiOku } from "@/lib/sayi";
import type { Sonuc } from "../form";

const oranlar = { komisyon: "Komisyon", kdv: "KDV", stopaj: "Stopaj", iade: "İade oranı" } as const;

/** Genel ayarları, ölçülerin maliyet ve fiyatlarını, elle girilen kargo ve komisyonları kaydeder. */
export async function fiyatlariKaydet(_onceki: Sonuc, form: FormData): Promise<Sonuc> {
  const { supabase } = await oturumZorunlu();
  const red = (mesaj: string): Sonuc => ({ tamam: false, mesaj: `${mesaj} Kaydedilmedi.` });
  const oku = (ad: string) => sayiOku(String(form.get(ad) ?? ""));

  const firma = FIRMALAR.find((f) => f === form.get("firma"));
  const hizmet = oku("hizmet");
  if (!firma || typeof hizmet !== "number") return red("Kargo firması veya hizmet bedeli hatalı.");
  const ayar: FiyatAyari = { firma, hizmet, komisyon: 0, kdv: 0, stopaj: 0, iade: 0, reklam: 0, hedef: null, asgari: null };
  for (const k of ["komisyon", "kdv", "stopaj", "iade"] as const) {
    const n = oku(k);
    if (typeof n !== "number" || n >= 100) return red(`${oranlar[k]} 0 ile 100 arasında olmalı.`);
    ayar[k] = n;
  }
  const [hedef, asgari, reklam] = [oku("hedef"), oku("asgari"), oku("reklam")];
  if (hedef === undefined || asgari === undefined) return red("Hedef veya asgari kâr okunamadı.");
  if (reklam === undefined) return red("Reklam payı okunamadı.");
  Object.assign(ayar, { hedef, asgari, reklam: reklam ?? 0 });

  const { data: mevcut, error } = await supabase.from("olculer").select("id, seri_id, yukseklik, en, maliyet, fiyat");
  if (error) return red("Ölçüler okunamadı.");
  const degisen = [];
  const istisnalar: Record<string, Istisna> = {};
  for (const o of mevcut) {
    const [maliyet, fiyat, kargo, komisyon] = ["maliyet", "fiyat", "kargo", "komisyon"].map((ad) => oku(`${ad}-${o.id}`));
    if (maliyet === undefined || fiyat === undefined || kargo === undefined || komisyon === undefined || (komisyon ?? 0) >= 100) {
      return red(`${o.yukseklik} × ${o.en}: sayı okunamadı. Örnek yazım: 1.239,90.`);
    }
    // Sayfa açıkken eklenen ölçü formda yoktur; ona dokunulmaz.
    if (form.has(`fiyat-${o.id}`) && (maliyet !== o.maliyet || fiyat !== o.fiyat)) degisen.push({ ...o, maliyet, fiyat });
    if (kargo !== null || komisyon !== null) istisnalar[o.id] = { kargo, komisyon };
  }
  const ayarKaydi = await supabase.from("ayarlar").upsert([{ anahtar: "fiyat_ayarlari", deger: ayar }, { anahtar: "olcu_istisnalari", deger: istisnalar }]);
  if (ayarKaydi.error) return red("Bağlantı hatası, tekrar deneyin.");
  if (degisen.length) {
    const kayit = await supabase.from("olculer").upsert(degisen);
    if (kayit.error) return { tamam: false, mesaj: "Ayarlar kaydedildi ama maliyet ve fiyatlar kaydedilemedi, tekrar deneyin." };
  }
  revalidatePath("/", "layout");
  return { tamam: true, mesaj: degisen.length ? `Kaydedildi; ${degisen.length} ölçünün maliyeti veya fiyatı değişti.` : "Kaydedildi; maliyet ve fiyatlar aynı." };
}
