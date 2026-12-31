"use server";

import { revalidatePath } from "next/cache";
import { oturumZorunlu } from "@/lib/oturum";
import { DosyaHatasi, dosyalariBirlestir, type Satir } from "@/lib/trendyol/ice-aktar";
import type { Sonuc } from "../form";

export async function iceAktar(_onceki: Sonuc, form: FormData): Promise<Sonuc> {
  const { supabase } = await oturumZorunlu();
  const stok = form.get("stok");
  const urun = form.get("urun");
  if (!(stok instanceof File) || !(urun instanceof File) || !stok.size || !urun.size) {
    return { tamam: false, mesaj: "İki dosyayı da seçin." };
  }

  const { data: olculer, error } = await supabase.from("olculer").select("yukseklik, en");
  if (error) return { tamam: false, mesaj: "Ölçüler okunamadı." };
  if (!olculer.length) return { tamam: false, mesaj: "Önce Yedek sayfasından başlangıç verisini yükleyin; ölçüler olmadan kanvas ürünler eşleşmez." };

  let satirlar: Satir[];
  try {
    satirlar = dosyalariBirlestir(new Uint8Array(await stok.arrayBuffer()), new Uint8Array(await urun.arrayBuffer()), olculer);
  } catch (hata) {
    if (hata instanceof DosyaHatasi) return { tamam: false, mesaj: hata.message };
    throw hata;
  }

  const kanvas = satirlar.filter((s) => s.kanvas);
  const modeller = [...new Set(kanvas.map((s) => s.model_kodu))].join(", ");
  const ozet = `${satirlar.length} satır: ${kanvas.length} kanvas${modeller && ` (${modeller})`}, ${satirlar.length - kanvas.length} diğer.`;
  if (form.get("islem") !== "aktar") return { tamam: true, mesaj: `${ozet} Dosyalar uygun, henüz kaydedilmedi.` };

  const sonuc = await supabase.rpc("ice_aktar", { satirlar, dosya_adi: `${stok.name} + ${urun.name}` });
  if (sonuc.error) {
    console.error("İçe aktarma:", sonuc.error.message);
    return { tamam: false, mesaj: "İçe aktarılamadı, hiçbir şey değişmedi." };
  }
  // Dosyada görülen taslak artık Trendyol'dadır.
  const yayin = await supabase.from("tasarimlar").update({ durum: "yayinda" }).in("durum", ["taslak", "yeniden_listelenecek"]).in("model_kodu", [...new Set(satirlar.map((s) => s.model_kodu))]);
  if (yayin.error) return { tamam: false, mesaj: `${ozet} Ürünler aktarıldı ama taslaklar yayında yapılamadı; dosyaları tekrar aktarın.` };
  revalidatePath("/", "layout");
  return { tamam: true, mesaj: `${ozet} ${sonuc.data.yeni_varyant} yeni eklendi, ${sonuc.data.yenilenen} yenilendi.` };
}
