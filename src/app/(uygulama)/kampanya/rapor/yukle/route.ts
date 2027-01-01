import { ayniKupon, KUPON_TURLERI } from "@/lib/kupon";
import type { Promosyon } from "@/lib/kampanya";
import { oturumZorunlu } from "@/lib/oturum";
import { DosyaHatasi } from "@/lib/trendyol/ice-aktar";
import { kuponRaporuOku, raporAnahtarlari } from "@/lib/trendyol/kupon-raporu";

/** Kupon raporlarını okur; sistemdeki kuponla eşleşeni günceller, eşleşmeyeni ekler. */
export async function POST(request: Request) {
  const { supabase } = await oturumZorunlu();
  const hata = (mesaj: string, status = 400) => Response.json({ hata: mesaj }, { status });
  const form = await request.formData();
  const dosyalar = form.getAll("dosya").filter((d): d is File => d instanceof File && d.size > 0);
  if (!dosyalar.length) return hata("Kupon raporlarını seçin.");

  const raporlar: ReturnType<typeof kuponRaporuOku>[] = [];
  for (const d of dosyalar) {
    try {
      raporlar.push(kuponRaporuOku(new Uint8Array(await d.arrayBuffer())));
    } catch (e) {
      if (e instanceof DosyaHatasi) return hata(`${d.name}: ${e.message}`);
      throw e;
    }
  }
  if (new Set(raporlar.map((r) => r.tur)).size !== raporlar.length) return hata("Aynı türden iki rapor seçildi; her türün yalnızca en yenisini seçin.");

  const { data, error } = await supabase.from("promosyonlar").select("id, tur, ad, karar, baslangic, bitis, katman, ayrinti").eq("tur", "kupon");
  if (error) return hata("Kayıtlar okunamadı, tekrar deneyin.", 500);
  const kayitlar = data as Pick<Promosyon, "id" | "tur" | "ad" | "karar" | "baslangic" | "bitis" | "katman" | "ayrinti">[];
  const raporZamani = new Date().toISOString();
  const satirlar = raporlar.flatMap((r) => r.satirlar);
  const kullanilan = new Set<string>();
  const [yeni, eslesen] = [[] as object[], [] as { id: string; bitis: string; ayrinti: Promosyon["ayrinti"] }[]];
  raporAnahtarlari(satirlar).forEach((raporAnahtari, i) => {
    const s = satirlar[i];
    const ad = KUPON_TURLERI[s.tur];
    const bos = kayitlar.filter((k) => !kullanilan.has(k.id));
    const kayit = bos.find((k) => k.ayrinti.raporAnahtari === raporAnahtari)
      ?? bos.find((k) => !k.ayrinti.raporAnahtari && ayniKupon(k, s));
    const sonuc = { raporAnahtari, raporZamani, rapor: s.rapor };
    if (kayit) {
      kullanilan.add(kayit.id);
      // Yorum kuponunun bitişi panelde tahmindir; gerçeği rapordan gelir.
      eslesen.push({ id: kayit.id, bitis: s.tur === "yorum" ? s.bitis : kayit.bitis, ayrinti: { ...kayit.ayrinti, ...sonuc } });
    } else yeni.push({ tur: "kupon", ad, karar: "katildi", baslangic: s.baslangic, bitis: s.bitis, katman: s.katman, ayrinti: { kapsam: s.kapsam, adet: s.adet, ...sonuc } });
  });
  const yazilan = await Promise.all([
    ...eslesen.map((e) => supabase.from("promosyonlar").update({ karar: "katildi", bitis: e.bitis, ayrinti: e.ayrinti }).eq("id", e.id)),
    ...(yeni.length ? [supabase.from("promosyonlar").insert(yeni)] : []),
  ]);
  if (yazilan.some((y) => y.error)) return hata("Sonuçlar kaydedilemedi, tekrar deneyin.", 500);
  return Response.json({ yeni: yeni.length, guncellenen: eslesen.length, bos: raporlar.filter((r) => !r.satirlar.length).map((r) => KUPON_TURLERI[r.tur]) });
}
