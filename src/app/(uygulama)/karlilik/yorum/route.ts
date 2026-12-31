import { karlilikIstemi, karlilikSemasi, karlilikYorumuOku } from "@/lib/gemini/karlilik-yorumu";
import { GeminiHatasi, metinUret } from "@/lib/gemini/uret";
import { karlilikVerisi } from "@/lib/karlilik-verisi";
import { oturumZorunlu } from "@/lib/oturum";

export const maxDuration = 150;

/** Seçili dönemi Gemini'ye yorumlatır. Sayıları kod hesaplar; yorum saklanmaz. */
export async function POST(request: Request) {
  const { supabase } = await oturumZorunlu();
  const hata = (mesaj: string, status: number) => Response.json({ hata: mesaj }, { status });
  const form = await request.formData();
  const veri = await karlilikVerisi(supabase, { bas: form.get("bas"), bit: form.get("bit"), tum: form.get("tum") });
  if (!veri || veri === "kurulum") return hata("Veriler okunamadı, tekrar deneyin.", 500);
  if (!veri.donem.sayi.tamam && !veri.reklamlar.some((r) => r.rapor)) return hata("Bu dönemde yorumlanacak veri yok.", 400);
  try {
    const yorum = karlilikYorumuOku(await metinUret(karlilikIstemi(veri), undefined, karlilikSemasi));
    return yorum ? Response.json(yorum) : hata("Gemini uygun bir yorum döndürmedi, tekrar deneyin.", 502);
  } catch (e) {
    if (e instanceof GeminiHatasi) return hata(e.message, 502);
    throw e;
  }
}
