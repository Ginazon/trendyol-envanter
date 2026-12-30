"use server";

import { revalidatePath } from "next/cache";
import { oturumZorunlu } from "@/lib/oturum";
import { GORSEL_SAYISI, linkleriEslestir } from "@/lib/trendyol/linkler";
import { modelKoduYap } from "@/lib/trendyol/yukleme";
import type { Sonuc } from "../form";

export async function linkleriKaydet(_onceki: Sonuc, form: FormData): Promise<Sonuc> {
  const { supabase } = await oturumZorunlu();
  // Yeniden listelenecek eski kayıtlar eşleşmez: yeni görseller yeni listelemenindir (K-24).
  const { data: tasarimlar, error } = await supabase.from("tasarimlar").select("model_kodu, ad, durum, gorseller").in("durum", ["taslak", "yayinda"]);
  if (error) return { tamam: false, mesaj: "Tasarımlar okunamadı, kaydedilmedi." };

  const { tam, sorunlar } = linkleriEslestir(String(form.get("linkler") ?? ""), tasarimlar.map((t) => t.model_kodu));
  if (!tam.length && !sorunlar.length) return { tamam: false, mesaj: "Metinde link bulunamadı." };

  const satirlar = tam.map(({ kok, modelKodu, gorseller }) => {
    const mevcut = tasarimlar.find((t) => t.model_kodu === modelKodu);
    const kayit = mevcut
      ? { model_kodu: mevcut.model_kodu, ad: mevcut.ad, durum: mevcut.durum, gorseller }
      : { model_kodu: modelKoduYap(kok), ad: kok, durum: "taslak", gorseller };
    const not = !mevcut ? "sistemde yok, taslak olarak eklenir" : mevcut.gorseller.some(Boolean) ? `kayıtlı ${mevcut.gorseller.filter(Boolean).length} linkin yerine geçer` : "kayıtlı linki yok";
    return { kayit, ozet: `✓ ${kayit.model_kodu}: 8 görsel (${not})` };
  });
  const ayrinti = [...satirlar.map((s) => s.ozet), ...sorunlar.map((s) => `✗ ${s}`)].join("\n");
  const sonuc = (mesaj: string) => ({ tamam: !sorunlar.length, mesaj: `${mesaj}\n${ayrinti}` });

  if (form.get("islem") !== "kaydet") return sonuc("Henüz kaydedilmedi.");
  if (!satirlar.length) return sonuc("Kaydedilecek tam takım yok.");

  // Tek istek: ya hepsi yazılır ya hiçbiri.
  const kayit = await supabase.from("tasarimlar").upsert(satirlar.map((s) => s.kayit), { onConflict: "model_kodu" });
  if (kayit.error) {
    console.error("Link kaydı:", kayit.error.message);
    return { tamam: false, mesaj: "Kaydedilemedi, hiçbir şey değişmedi." };
  }
  revalidatePath("/", "layout");
  return sonuc(`${satirlar.length} tasarımın linkleri kaydedildi.`);
}

/** Tek tasarımın 8 link kutusunu kaydeder; yalnızca değiştirdiğiniz kutu değişir. */
export async function kutulariKaydet(_onceki: Sonuc, form: FormData): Promise<Sonuc> {
  const { supabase } = await oturumZorunlu();
  const gorseller = Array.from({ length: GORSEL_SAYISI }, (_, i) => String(form.get(`gorsel${i + 1}`) ?? "").trim());
  const hatali = gorseller.flatMap((g, i) => (g && (!g.startsWith("https://") || /\s/.test(g) || !URL.canParse(g)) ? [i + 1] : []));
  if (hatali.length) return { tamam: false, mesaj: `Kaydedilmedi. Tek bir https:// linki olmalı: görsel ${hatali.join(", ")}` };
  const ayni = gorseller.flatMap((g, i) => (g && gorseller.indexOf(g) !== i ? [`${gorseller.indexOf(g) + 1} ve ${i + 1}`] : []));
  if (ayni.length) return { tamam: false, mesaj: `Kaydedilmedi. Aynı link iki kez yazılmış: görsel ${ayni.join(", ")}` };
  const id = String(form.get("id"));
  const { data: eski } = await supabase.from("tasarimlar").select("gorseller").eq("id", id).maybeSingle();
  if (!eski) return { tamam: false, mesaj: "Tasarım bulunamadı." };
  const degisen = gorseller.flatMap((g, i) => (g !== (eski.gorseller[i] ?? "") ? [i + 1] : []));
  if (!degisen.length) return { tamam: true, mesaj: "Değişiklik yok." };
  const kayit = await supabase.from("tasarimlar").update({ gorseller: gorseller.some(Boolean) ? gorseller : [] }).eq("id", id);
  if (kayit.error) return { tamam: false, mesaj: "Kaydedilemedi, tekrar deneyin." };
  revalidatePath("/", "layout");
  return { tamam: true, mesaj: `Görsel ${degisen.join(", ")} güncellendi.` };
}
