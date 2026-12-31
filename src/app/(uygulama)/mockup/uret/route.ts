import { randomInt } from "node:crypto";
import sharp from "sharp";
import { istem, seriMi, turMu } from "@/lib/gemini/odalar";
import { GeminiHatasi, gorselUret } from "@/lib/gemini/uret";
import { BOY, EN } from "@/lib/mockup/yerlesim";
import { oturumZorunlu } from "@/lib/oturum";

export const maxDuration = 300;

/** Tablo resmini Gemini'ye verip tek oda veya detay görseli döndürür. Hiçbiri sistemde saklanmaz. */
export async function POST(request: Request) {
  await oturumZorunlu();
  const form = await request.formData().catch(() => null);
  const resim = form?.get("resim");
  const tur = form?.get("tur");
  const seri = form?.get("seri");
  if (!(resim instanceof File) || !resim.size || !turMu(tur) || !seriMi(seri)) {
    return Response.json({ hata: "Geçersiz istek." }, { status: 400 });
  }
  try {
    const kaynak = Buffer.from(await resim.arrayBuffer());
    const gorsel = await gorselUret(istem(tur, randomInt(1000), seri, form?.get("yon") === "dikey"), { oran: "2:3", boyut: "2K", kaynak });
    const jpg = await sharp(gorsel).resize(EN, BOY, { fit: "cover" }).jpeg({ quality: 92 }).toBuffer();
    return new Response(new Uint8Array(jpg), { headers: { "content-type": "image/jpeg", "cache-control": "no-store" } });
  } catch (hata) {
    if (hata instanceof GeminiHatasi) return Response.json({ hata: hata.message }, { status: 502 });
    throw hata;
  }
}
