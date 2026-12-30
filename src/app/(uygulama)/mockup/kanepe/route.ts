import { randomUUID } from "node:crypto";
import { kanepeIstemi } from "@/lib/gemini/odalar";
import { GeminiHatasi, gorselUret } from "@/lib/gemini/uret";
import { oturumZorunlu } from "@/lib/oturum";

export const maxDuration = 300;

const hataVer = (hata: string, status = 500) => Response.json({ hata }, { status });

/** Ölçü rehberinin kanepeli odası. Bir kez üretilip saklanır; { yeni: true } ile değiştirilir. */
export async function POST(request: Request) {
  const { supabase } = await oturumZorunlu();
  const { yeni } = await request.json().catch(() => ({}));
  const depo = supabase.storage.from("sahneler");
  const { data: eskiler, error } = await supabase.from("sahneler").select("id, dosya").eq("oda", "olcu").order("olusturma", { ascending: false });
  if (error) return hataVer("Veritabanı hazır değil; 0003_sahneler.sql çalıştırılmalı.");

  let dosya = eskiler[0]?.dosya;
  if (!dosya || yeni === true) {
    try {
      const gorsel = await gorselUret(kanepeIstemi, { oran: "3:2", boyut: "1K" });
      dosya = `olcu/${randomUUID()}.jpg`;
      const yukleme = await depo.upload(dosya, gorsel, { contentType: "image/jpeg" });
      if (yukleme.error) return hataVer("Kanepeli oda üretildi ama saklanamadı.");
      const kayit = await supabase.from("sahneler").insert({ oda: "olcu", dosya, onayli: true });
      if (kayit.error) return hataVer("Kanepeli oda üretildi ama kaydedilemedi.");
    } catch (hata) {
      if (hata instanceof GeminiHatasi) return hataVer(hata.message, 502);
      throw hata;
    }
    if (eskiler.length) {
      await supabase.from("sahneler").delete().in("id", eskiler.map((s) => s.id));
      await depo.remove(eskiler.map((s) => s.dosya));
    }
  }
  const adres = await depo.createSignedUrl(dosya, 3600);
  if (adres.error) return hataVer("Kanepeli oda okunamadı.");
  return Response.json({ url: adres.data.signedUrl });
}
