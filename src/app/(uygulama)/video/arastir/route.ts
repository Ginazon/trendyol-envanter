import { arastir, GeminiHatasi } from "@/lib/gemini/uret";
import { oturumZorunlu } from "@/lib/oturum";
import { arastirmaIstemi } from "@/lib/video/senaryo";

export const maxDuration = 150;

/** Eseri kaynaklarıyla araştırır. Hiçbir şey kaydetmez. */
export async function POST(request: Request) {
  await oturumZorunlu();
  const form = await request.formData().catch(() => null);
  const resim = form?.get("resim");
  const ad = String(form?.get("ad") ?? "").trim().slice(0, 200);
  if (!(resim instanceof File) || !resim.size || !ad) return Response.json({ hata: "Resmi seçin ve tablo adını yazın." }, { status: 400 });
  try {
    return Response.json(await arastir(arastirmaIstemi(ad, String(form?.get("not") ?? "").trim().slice(0, 1000)), Buffer.from(await resim.arrayBuffer())));
  } catch (e) {
    if (e instanceof GeminiHatasi) return Response.json({ hata: e.message }, { status: 502 });
    throw e;
  }
}
