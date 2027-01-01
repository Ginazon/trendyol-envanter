"use server";

import { revalidatePath } from "next/cache";
import { aralikGecerli, type Karar, katmanGecerli, type Promosyon, saatMi } from "@/lib/kampanya";
import { oturumZorunlu } from "@/lib/oturum";
import type { Sonuc } from "../form";

const BAGLANTI: Sonuc = { tamam: false, mesaj: "Bağlantı hatası, tekrar deneyin." };

/** Kupon veya teklif kaydeder; karar Kayıtlar sayfasında verilir. */
export async function promosyonKaydet(p: Pick<Promosyon, "tur" | "ad" | "baslangic" | "bitis" | "katman" | "ayrinti" | "urunler">): Promise<Sonuc> {
  const { supabase } = await oturumZorunlu();
  const red = (mesaj: string): Sonuc => ({ tamam: false, mesaj: `${mesaj} Kaydedilmedi.` });
  const ad = String(p.ad ?? "").trim().slice(0, 200);
  if (p.tur !== "kupon" && p.tur !== "teklif") return red("Geçersiz istek.");
  if (!ad) return red("Ad yazın.");
  if (!aralikGecerli(p)) return red("Başlangıç ve bitiş tarihini girin.");
  if (p.tur === "kupon" ? !p.katman || !katmanGecerli(p.katman) : p.katman) return red("İndirimi kontrol edin; TL indirimi alt limitten küçük olmalı.");
  if (!Array.isArray(p.urunler) || !p.urunler.every((u) => u.barkod && Number.isFinite(u.fiyat) && Number.isFinite(u.musteri))) return red("Ürünler okunamadı.");
  const { error } = await supabase.from("promosyonlar").insert({ tur: p.tur, ad, baslangic: p.baslangic, bitis: p.bitis, katman: p.katman, ayrinti: p.ayrinti ?? {}, urunler: p.urunler });
  if (error) return BAGLANTI;
  revalidatePath("/kampanya", "layout");
  return { tamam: true, mesaj: p.tur === "kupon" ? "Kaydedildi. Kuponu Trendyol'da açınca Kayıtlar sayfasında \"Açtım\" olarak işaretleyin." : "Kaydedildi. Kararınızı Kayıtlar sayfasında işaretleyin." };
}

export async function kararVer(id: string, karar: Karar): Promise<Sonuc> {
  const { supabase } = await oturumZorunlu();
  const { error } = await supabase.from("promosyonlar").update({ karar }).eq("id", id);
  if (error) return BAGLANTI;
  revalidatePath("/kampanya", "layout");
  return { tamam: true, mesaj: "" };
}

export async function bitisDegistir(id: string, bitis: string, bitisSaati: string | null): Promise<Sonuc> {
  const { supabase } = await oturumZorunlu();
  const { data, error } = await supabase.from("promosyonlar").select("baslangic, ayrinti").eq("id", id).single();
  if (error) return BAGLANTI;
  if (!aralikGecerli({ baslangic: data.baslangic, bitis })) return { tamam: false, mesaj: "Bitiş, başlangıçtan önce olamaz. Kaydedilmedi." };
  const yazilan = await supabase.from("promosyonlar").update({ bitis, ayrinti: { ...data.ayrinti, bitisSaati: saatMi(bitisSaati) ? bitisSaati : null } }).eq("id", id);
  if (yazilan.error) return BAGLANTI;
  revalidatePath("/kampanya", "layout");
  return { tamam: true, mesaj: "" };
}

export async function promosyonSil(id: string): Promise<Sonuc> {
  const { supabase } = await oturumZorunlu();
  const { error } = await supabase.from("promosyonlar").delete().eq("id", id);
  if (error) return BAGLANTI;
  revalidatePath("/kampanya", "layout");
  return { tamam: true, mesaj: "" };
}
