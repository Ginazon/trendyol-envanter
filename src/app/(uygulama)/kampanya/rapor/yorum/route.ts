import { type YorumSatiri, yorumIstemi, yorumOku, yorumSemasi } from "@/lib/gemini/kupon-yorumu";
import { GeminiHatasi, metinUret } from "@/lib/gemini/uret";
import { kampanyaVerisi } from "@/lib/kampanya-verisi";
import { EN_AZ_KULLANIM, indirimPayi, kuponToplamlari } from "@/lib/kupon";
import { oturumZorunlu } from "@/lib/oturum";
import { katmanMetni } from "../../ortak";
import { kuponSatirlari } from "../satirlar";

export const maxDuration = 150;

/** Raporu olan kuponları Gemini'ye yorumlatır. Sayıları kod hesaplar; yorum saklanmaz. */
export async function POST() {
  const { supabase } = await oturumZorunlu();
  const hata = (mesaj: string, status: number) => Response.json({ hata: mesaj }, { status });
  const veri = await kampanyaVerisi(supabase);
  if (!veri) return hata("Veriler okunamadı, tekrar deneyin.", 500);
  const hepsi = kuponSatirlari(veri);
  if (!hepsi.some((s) => s.rapor.kullanilan > 0)) return hata("Kullanılmış kupon yok; yorumlanacak veri oluşunca deneyin.", 400);
  const satirlar = hepsi.filter((s) => s.rapor.kullanilan >= EN_AZ_KULLANIM).slice(0, 40).map(({ p, no, rapor, sonuc }): YorumSatiri => ({
    no, tur: p.ad, tarih: `${p.baslangic} / ${p.bitis}`, indirim: p.katman ? katmanMetni(p.katman) : "", kapsam: p.ayrinti.kapsam ?? "", durum: rapor.durum,
    kullanilan: rapor.kullanilan, limit: rapor.limit, toplanan: rapor.toplanan, takipci: rapor.takipci, yorum: rapor.yorum,
    siparis: rapor.siparis, ciro: rapor.ciro, harcanan: rapor.harcanan, indirimPayiYuzde: Math.round((indirimPayi(rapor) ?? 0) * 10) / 10, tahminiKar: sonuc && Math.round(sonuc.kar), basaBasYuzde: sonuc?.basaBas == null ? null : Math.round(sonuc.basaBas),
  }));
  try {
    const yorum = yorumOku(await metinUret(yorumIstemi(satirlar, kuponToplamlari(hepsi.map((s) => ({ ad: s.p.ad, rapor: s.rapor }))), veri.bugun), undefined, yorumSemasi), satirlar);
    return yorum ? Response.json(yorum) : hata("Gemini uygun bir yorum döndürmedi, tekrar deneyin.", 502);
  } catch (e) {
    if (e instanceof GeminiHatasi) return hata(e.message, 502);
    throw e;
  }
}
