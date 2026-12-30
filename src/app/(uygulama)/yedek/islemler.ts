"use server";

import { revalidatePath } from "next/cache";
import { oturumZorunlu } from "@/lib/oturum";
import type { Sonuc } from "../form";

export async function geriYukle(_onceki: Sonuc, form: FormData): Promise<Sonuc> {
  const { supabase } = await oturumZorunlu();
  const dosya = form.get("dosya");
  if (!(dosya instanceof File) || !dosya.size) return { tamam: false, mesaj: "Yedek dosyasını seçin." };
  if (form.get("onay") !== "on") return { tamam: false, mesaj: "Onay kutusunu işaretleyin." };

  let yedek;
  try {
    yedek = JSON.parse(await dosya.text());
  } catch {
    return { tamam: false, mesaj: "Bu dosya geçerli bir yedek değil. Veriler değişmedi." };
  }
  const { error } = await supabase.rpc("yedek_geri_yukle", { yedek });
  if (error) {
    console.error("Geri yükleme:", error.message);
    return { tamam: false, mesaj: "Yedek geri yüklenemedi: dosya bozuk veya eksik. Veriler değişmedi." };
  }
  revalidatePath("/", "layout");
  return { tamam: true, mesaj: `Geri yüklendi: ${yedek.olculer.length} ölçü, ${yedek.tasarimlar.length} tasarım, ${yedek.varyantlar.length} varyant.` };
}
