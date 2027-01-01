import { aralikGecerli, indirimUygula, type Katman, katmanGecerli, saatMi } from "@/lib/kampanya";
import { oturumZorunlu } from "@/lib/oturum";
import { DosyaHatasi } from "@/lib/trendyol/ice-aktar";
import { kampanyaOku, kampanyaYaz } from "@/lib/trendyol/kampanya-dosyasi";

export type KampanyaSecimi = { id: string; katman: Katman; baslangic: string; bitis: string; bitisSaati: string | null; urunler: { barkod: string; fiyat: number }[] };

/** Katılım dosyasını okur; "secim" gönderilirse doldurulmuş dosyayı verir ve kampanyaları kaydeder. */
export async function POST(request: Request) {
  const { supabase } = await oturumZorunlu();
  const form = await request.formData();
  const hata = (mesaj: string, status = 400) => Response.json({ hata: mesaj }, { status });
  const yuklenen = form.get("dosya");
  if (!(yuklenen instanceof File) || !yuklenen.size) return hata("Kampanya dosyasını seçin.");
  try {
    const dosya = new Uint8Array(await yuklenen.arrayBuffer());
    const icerik = kampanyaOku(dosya);
    const istenen = form.get("secim");
    if (typeof istenen !== "string") return Response.json(icerik);

    let secim: KampanyaSecimi[];
    try {
      secim = (JSON.parse(istenen) as KampanyaSecimi[]).map((k) => ({
        id: String(k.id), baslangic: k.baslangic, bitis: k.bitis, bitisSaati: saatMi(k.bitisSaati) ? k.bitisSaati : null,
        katman: { tur: k.katman.tur, deger: Number(k.katman.deger), altLimit: Number(k.katman.altLimit), trendyolPayi: Number(k.katman.trendyolPayi) },
        urunler: k.urunler.map((u) => ({ barkod: String(u.barkod), fiyat: Math.round(Number(u.fiyat) * 100) / 100 })),
      }));
    } catch {
      return hata("Geçersiz istek.");
    }
    if (!secim.length || secim.some((k) => !k.urunler.length)) return hata("Dosyaya girecek ürün seçilmedi.");
    for (const k of secim) {
      const ad = icerik.kampanyalar.find((x) => x.id === k.id)?.ad ?? k.id;
      if (!aralikGecerli(k)) return hata(`${ad}: başlangıç ve bitiş tarihini girin.`);
      if (!katmanGecerli(k.katman)) return hata(`${ad}: indirimi kontrol edin.`);
    }
    const sonuc = kampanyaYaz(dosya, new Map(secim.map((k) => [k.id, new Map(k.urunler.map((u) => [u.barkod, u.fiyat]))])));

    const zaman = new Date().toLocaleString("sv-SE", { timeZone: "Europe/Istanbul" }).replace(/[ :]/g, "-");
    const dosya_adi = `woodretro-kampanya-${zaman}.xlsx`;
    const gecmis = await supabase.from("dosya_gecmisi").insert({ tur: "kampanya", dosya_adi, satir_sayisi: sonuc.satirSayisi, ozet: { kampanyalar: secim.map((k) => k.id) } });
    if (gecmis.error) return hata("Dosya geçmişe kaydedilemedi, tekrar deneyin.", 500);
    // Aynı kampanya için yeniden dosya alınırsa karar verilmemiş eski kaydın yerine yenisi geçer.
    const eski = await supabase.from("promosyonlar").select("id").eq("tur", "kampanya").eq("karar", "bekliyor").in("trendyol_id", secim.map((k) => k.id));
    const yeni = eski.error ? eski : await supabase.from("promosyonlar").insert(
      secim.map((k) => ({
        tur: "kampanya", trendyol_id: k.id, ad: icerik.kampanyalar.find((x) => x.id === k.id)!.ad, baslangic: k.baslangic, bitis: k.bitis, katman: k.katman, ayrinti: k.bitisSaati ? { bitisSaati: k.bitisSaati } : {},
        urunler: k.urunler.map((u) => ({ ...u, musteri: Math.round(indirimUygula(u.fiyat, [k.katman]).musteri * 100) / 100 })),
      })),
    );
    if (yeni.error) return hata("Kampanya kaydedilemedi. Veritabanı kurulumu (0006) eksik olabilir.", 500);
    if (eski.data?.length) await supabase.from("promosyonlar").delete().in("id", eski.data.map((x) => x.id));
    return new Response(new Uint8Array(sonuc.dosya), {
      headers: {
        "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
        "content-disposition": `attachment; filename="${dosya_adi}"`,
        "cache-control": "no-store",
      },
    });
  } catch (e) {
    if (e instanceof DosyaHatasi) return hata(e.message);
    throw e;
  }
}
