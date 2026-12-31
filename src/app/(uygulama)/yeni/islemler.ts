"use server";

import { revalidatePath } from "next/cache";
import { yonlu } from "@/lib/mockup/yerlesim";
import { oturumZorunlu } from "@/lib/oturum";
import { ortamAl } from "@/lib/trendyol/sablon";
import { barkodYap, baslikYaz, bilinmeyenAlanlar, boyutYaz, EN_UZUN_BASLIK, EN_UZUN_MODEL, metinAlanlari, modelKoduYap } from "@/lib/trendyol/yukleme";
import type { Sonuc } from "../form";

const olmadi = (mesaj: string): Sonuc => ({ tamam: false, mesaj });

/** Yeni tasarım ekler veya taslağı günceller; barkodlar seçilen serinin ölçülerinden oluşur. */
export async function tasarimKaydet(_onceki: Sonuc, form: FormData): Promise<Sonuc> {
  const { supabase } = await oturumZorunlu();
  const al = (ad: string) => String(form.get(ad) ?? "").trim();
  const id = al("id");

  if (form.get("islem") === "sil") {
    // Trendyol'da görülmüş ürün silinmez; ice_aktar bu alanı doldurur.
    const { data, error } = await supabase.from("tasarimlar").select("durum, varyantlar(trendyol_fiyat)").eq("id", id).maybeSingle();
    if (error || !data) return olmadi("Tasarım bulunamadı.");
    if (data.durum !== "taslak" || data.varyantlar.some((v) => v.trendyol_fiyat !== null)) return olmadi("Bu tasarım Trendyol'da var, buradan silinemez.");
    const varyant = await supabase.from("varyantlar").delete().eq("tasarim_id", id);
    const tasarim = varyant.error ? varyant : await supabase.from("tasarimlar").delete().eq("id", id);
    if (tasarim.error) return olmadi("Silinemedi, tekrar deneyin.");
    revalidatePath("/", "layout");
    return { tamam: true, mesaj: "Silindi." };
  }

  const [ortam, seri] = await Promise.all([
    ortamAl(supabase),
    supabase.from("seriler").select("id, olculer(id, yukseklik, en)").eq("id", al("seri_id")).maybeSingle(),
  ]);
  if (!ortam) return olmadi("Ayarlar okunamadı, kaydedilmedi.");
  if (!seri.data) return olmadi("Seri seçin.");
  const { secenekler } = ortam.sablon;

  const yon = al("yon");
  if (yon !== "yatay" && yon !== "dikey") return olmadi("Yatay veya dikey seçin.");
  const dikey = yon === "dikey";
  const alanlar = { dikey, ad: al("ad"), tema: al("tema"), renk: al("renk"), baslik: al("baslik") || null, aciklama: al("aciklama") || null };
  if (!alanlar.ad) return olmadi("Tablo adını yazın.");
  if (!secenekler["Tema / Stil"].includes(alanlar.tema) || !secenekler["Web Color"].includes(alanlar.renk)) return olmadi("Tema ve rengi listeden seçin.");
  const yabanci = [...bilinmeyenAlanlar(alanlar.baslik ?? "", metinAlanlari.baslik), ...bilinmeyenAlanlar(alanlar.aciklama ?? "", metinAlanlari.aciklama)];
  if (yabanci.length) return olmadi(`Bilinmeyen alan: ${yabanci.join(", ")}`);
  const baslik = baslikYaz({ ...alanlar, model_kodu: "", gorseller: [], varyantlar: [] }, ortam);
  if (baslik.length > EN_UZUN_BASLIK) return olmadi(`Başlık ${baslik.length} karakter oluyor, en çok ${EN_UZUN_BASLIK} olabilir. Tablo adını kısaltın veya başlığı elle yazın.`);

  let tasarim: { id: string; model_kodu: string } | null;
  if (id) {
    const kayit = await supabase.from("tasarimlar").update({ ...alanlar, seri_id: seri.data.id }).eq("id", id).eq("durum", "taslak").select("id, model_kodu").maybeSingle();
    tasarim = kayit.data;
    if (!tasarim) return olmadi("Kaydedilemedi; tasarım artık taslak olmayabilir.");
  } else {
    const model_kodu = modelKoduYap(al("model_kodu"));
    if (!model_kodu || model_kodu.length > EN_UZUN_MODEL) return olmadi(`Model kodu 1-${EN_UZUN_MODEL} harf veya rakam olmalı.`);
    const kayit = await supabase.from("tasarimlar").insert({ ...alanlar, model_kodu, seri_id: seri.data.id, durum: "taslak" }).select("id, model_kodu").maybeSingle();
    if (kayit.error?.code === "23505") return olmadi(`${model_kodu} model kodu zaten var. Aşağıdaki taslaklardan düzenleyin veya başka kod verin.`);
    tasarim = kayit.data;
    if (!tasarim) return olmadi("Kaydedilemedi, tekrar deneyin.");
  }

  const { id: tasarim_id, model_kodu } = tasarim;
  const olculer = seri.data.olculer.map((o) => yonlu(o, dikey));
  const satirlar = olculer.flatMap((o) => {
    const boyut = boyutYaz(o, secenekler["Boyut/Ebat"]);
    const barkod = barkodYap(model_kodu, o);
    return boyut ? [{ tasarim_id, olcu_id: o.id, barkod, stok_kodu: barkod, boyut }] : [];
  });
  const atlanan = olculer.filter((o) => !boyutYaz(o, secenekler["Boyut/Ebat"]));
  // Var olan barkod ve istisna fiyatı korunur; seri veya yön değiştiyse eski ölçüler gider.
  const ekleme = await supabase.from("varyantlar").upsert(satirlar, { onConflict: "barkod", ignoreDuplicates: true });
  const temizlik = ekleme.error
    ? ekleme
    : await supabase.from("varyantlar").delete().eq("tasarim_id", tasarim_id).is("trendyol_fiyat", null).not("barkod", "in", `(${satirlar.map((s) => `"${s.barkod}"`).join(",")})`);
  revalidatePath("/", "layout");
  if (temizlik.error) return olmadi(`${model_kodu} kaydedildi ama ölçüleri oluşturulamadı; aşağıdaki taslaktan tekrar kaydedin.`);
  const not = atlanan.length ? ` Trendyol listesinde olmayan ölçü atlandı: ${atlanan.map((o) => `${o.yukseklik}×${o.en}`).join(", ")}.` : "";
  return { tamam: true, mesaj: `${model_kodu}: ${satirlar.length} ölçüyle kaydedildi.${not}` };
}
