import { oturumZorunlu } from "@/lib/oturum";
import { DosyaHatasi } from "@/lib/trendyol/ice-aktar";
import { karsilastir } from "../ortak";

export async function POST(request: Request) {
  const { supabase } = await oturumZorunlu();
  try {
    const { satirlar, dosyadaOlmayan } = await karsilastir(supabase, await request.formData());
    return Response.json({ satirlar, dosyadaOlmayan });
  } catch (hata) {
    if (hata instanceof DosyaHatasi) return Response.json({ hata: hata.message }, { status: 400 });
    throw hata;
  }
}
