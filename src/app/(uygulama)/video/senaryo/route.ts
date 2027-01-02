import { GeminiHatasi, metinUret } from "@/lib/gemini/uret";
import { oturumZorunlu } from "@/lib/oturum";
import { senaryoIstemi, senaryoOku, senaryoSemasi } from "@/lib/video/senaryo";

export const maxDuration = 150;

/** Tablo resminden anlatım metni ve yakınlaşılacak yerleri önerir. Hiçbir şey kaydetmez (K-11). */
export async function POST(request: Request) {
  await oturumZorunlu();
  const hata = (mesaj: string, status: number) => Response.json({ hata: mesaj }, { status });
  const form = await request.formData().catch(() => null);
  const resim = form?.get("resim");
  const tarz = form?.get("tarz");
  const al = (ad: string, enCok: number) => String(form?.get(ad) ?? "").trim().slice(0, enCok);
  const ad = al("ad", 200);
  if (!(resim instanceof File) || !resim.size || !ad || (tarz !== "merak" && tarz !== "hikaye")) return hata("Resmi seçin ve tablo adını yazın.", 400);
  try {
    const istem = senaryoIstemi({ ad, not: al("not", 1000), arastirma: al("arastirma", 8000), tarz, masal: form?.get("masal") === "1" });
    const senaryo = senaryoOku(await metinUret(istem, Buffer.from(await resim.arrayBuffer()), senaryoSemasi));
    return senaryo ? Response.json(senaryo) : hata("Gemini uygun bir metin döndürmedi, tekrar deneyin.", 502);
  } catch (e) {
    if (e instanceof GeminiHatasi) return hata(e.message, 502);
    throw e;
  }
}
