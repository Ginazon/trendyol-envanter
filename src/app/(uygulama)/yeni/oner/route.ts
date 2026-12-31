import { type Oneri, oneriIstemi, oneriOku, oneriSemasi, oneriUyarilari } from "@/lib/gemini/metin";
import { GeminiHatasi, metinUret } from "@/lib/gemini/uret";
import { oturumZorunlu } from "@/lib/oturum";
import { ortamAl } from "@/lib/trendyol/sablon";
import { doldur } from "@/lib/trendyol/yukleme";

export const maxDuration = 150;
export type OneriYaniti = Oneri & { uyarilar: string[] };

/** Tablo resminden başlık ve açıklama önerir. Hiçbir şey kaydetmez (K-11). */
export async function POST(request: Request) {
  const { supabase } = await oturumZorunlu();
  const hata = (mesaj: string, status: number) => Response.json({ hata: mesaj }, { status });
  const form = await request.formData().catch(() => null);
  const resim = form?.get("resim");
  const al = (ad: string) => String(form?.get(ad) ?? "").trim().slice(0, 200);
  const [ad, tema] = [al("ad"), al("tema")];
  if (!(resim instanceof File) || !resim.size) return hata("Tablo resmini seçin.", 400);
  if (!ad) return hata("Önce tablo adını yazın.", 400);
  const ortam = await ortamAl(supabase);
  if (!ortam) return hata("Ayarlar okunamadı, tekrar deneyin.", 500);

  const alanlar = { marka: ortam.sabit.marka ?? "", ad, tema, renk: "" };
  const urunBilgisi = doldur(ortam.metinler.aciklama.replace(/\{olcu\}(\s*cm)?/g, ""), alanlar);
  try {
    const istem = oneriIstemi({ ad, tema, ornekBaslik: doldur(ortam.metinler.baslik, alanlar), urunBilgisi });
    const oneri = oneriOku(await metinUret(istem, Buffer.from(await resim.arrayBuffer()), oneriSemasi));
    if (!oneri) return hata("Gemini uygun bir metin döndürmedi, tekrar deneyin.", 502);
    return Response.json({ ...oneri, uyarilar: oneriUyarilari(oneri, urunBilgisi) } satisfies OneriYaniti);
  } catch (e) {
    if (e instanceof GeminiHatasi) return hata(e.message, 502);
    throw e;
  }
}
