import { GeminiHatasi, seslendir } from "@/lib/gemini/uret";
import { oturumZorunlu } from "@/lib/oturum";
import { EN_UZUN_CUMLE, TARZLAR } from "@/lib/video/senaryo";

export const maxDuration = 75;
const SESLER = { kadin: "Sulafat", erkek: "Algieba" } as const;

/** Onaylanan tek cümleyi seslendirir. Dakikalık sınırda 429 döner, tarayıcı bekleyip yeniden ister. */
export async function POST(request: Request) {
  await oturumZorunlu();
  const g = await request.json().catch(() => null);
  const metin = typeof g?.metin === "string" ? g.metin.trim() : "";
  if (!metin || metin.length > EN_UZUN_CUMLE || (g.ses !== "kadin" && g.ses !== "erkek") || (g.tarz !== "merak" && g.tarz !== "hikaye")) {
    return Response.json({ hata: `Bölüm boş olamaz ve ${EN_UZUN_CUMLE} karakteri geçemez.` }, { status: 400 });
  }
  try {
    const wav = await seslendir(metin, SESLER[g.ses as keyof typeof SESLER], TARZLAR[g.tarz as keyof typeof TARZLAR].okuma);
    return new Response(new Uint8Array(wav), { headers: { "content-type": "audio/wav", "cache-control": "no-store" } });
  } catch (e) {
    if (e instanceof GeminiHatasi) return Response.json({ hata: e.message }, { status: e.bekle ? 429 : 502 });
    throw e;
  }
}
