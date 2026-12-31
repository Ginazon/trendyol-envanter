import { oturumZorunlu } from "@/lib/oturum";
import { type Bilgi, bilgiOku } from "@/lib/trendyol/bilgi-farki";
import { BEKLEYEN, type Bekleyenler, bilgiVerisi } from "@/lib/trendyol/bilgi-verisi";
import { DosyaHatasi } from "@/lib/trendyol/ice-aktar";
import { bilgiSorunu, urunBilgiOku, urunBilgiYaz } from "@/lib/trendyol/urun-bilgi";

/** Seçilen ürünlerin güncelleme dosyasını verir; yeni bilgileri sisteme de yazar. */
export async function POST(request: Request) {
  const { supabase } = await oturumZorunlu();
  const form = await request.formData();
  const hata = (mesaj: string, status = 400) => Response.json({ hata: mesaj }, { status });
  try {
    const veri = await bilgiVerisi(supabase);
    if (!veri) return hata("Ürünler okunamadı, tekrar deneyin.", 500);
    const { kayitlar, modeller } = veri;

    let ham: unknown;
    try {
      ham = JSON.parse(String(form.get("degisimler")));
    } catch {
      return hata("Geçersiz istek.");
    }
    const degisimler = new Map<string, Bilgi>();
    for (const x of Array.isArray(ham) ? ham : []) {
      const eski = modeller.find((m) => m.model === x?.model);
      if (!eski) return hata("Seçilen ürün bulunamadı.");
      const yeni = bilgiOku(eski, x);
      const sorun = bilgiSorunu(eski, yeni);
      if (sorun) return hata(`${eski.model}: ${sorun}`);
      degisimler.set(eski.model, yeni);
    }
    if (!degisimler.size) return hata("Dosyaya girecek ürün seçilmedi.");
    const sonuc = urunBilgiYaz(veri.dosya, degisimler, veri.desiler);

    // Değişen linkler ve metinler sistemdeki kayda da işlenir; değişmeyen link kutularına dokunulmaz.
    for (const [model, yeni] of degisimler) {
      const eski = modeller.find((m) => m.model === model)!;
      const kayit = kayitlar.find((k) => k.model_kodu === model)!;
      const gorseller = yeni.gorseller.map((g, i) => (g !== eski.gorseller[i] ? g : (kayit.gorseller[i] ?? "")));
      const { error } = await supabase.from("tasarimlar").update({ baslik: yeni.baslik, aciklama: yeni.aciklama, gorseller: gorseller.some(Boolean) ? gorseller : [] }).eq("id", kayit.id);
      if (error) return hata("Değişiklikler sisteme kaydedilemedi, tekrar deneyin.", 500);
    }
    // Saklanan Trendyol satırı inen dosyayla aynı kalır; sonraki düzenleme bunun üzerinden yapılır.
    const satirlar = new Map(urunBilgiOku(sonuc.dosya).flatMap((m) => m.satirlar.map((s) => [s.barkod, { m, s }] as const)));
    const yazilan = await Promise.all(
      veri.varyantlar.flatMap((v) => {
        const x = satirlar.get(v.barkod);
        if (!x) return [];
        const urun_listesi = { ...v.kaynak.urun_listesi, "Ürün Adı": x.m.baslik, "Ürün Açıklaması": x.m.aciklama, Desi: x.s.desi.toFixed(1), ...Object.fromEntries(x.m.gorseller.map((g, i) => [`Görsel ${i + 1}`, g])) };
        return [supabase.from("varyantlar").update({ kaynak: { ...v.kaynak, urun_listesi } }).eq("id", v.id)];
      }),
    );
    if (yazilan.some((y) => y.error)) return hata("Değişiklikler sisteme kaydedilemedi, tekrar deneyin.", 500);
    const kalan: Bekleyenler = Object.fromEntries(Object.entries(veri.bekleyenler).filter(([model]) => !degisimler.has(model)));
    const bekleyen = await supabase.from("ayarlar").upsert({ anahtar: BEKLEYEN, deger: kalan });
    if (bekleyen.error) return hata("Değişiklikler sisteme kaydedilemedi, tekrar deneyin.", 500);
    const zaman = new Date().toLocaleString("sv-SE", { timeZone: "Europe/Istanbul" }).replace(/[ :]/g, "-");
    const dosya_adi = `woodretro-urun-bilgi-${zaman}.xlsx`;
    const gecmis = await supabase.from("dosya_gecmisi").insert({ tur: "urun_bilgi", dosya_adi, satir_sayisi: sonuc.satirSayisi, ozet: { modeller: [...degisimler.keys()] } });
    if (gecmis.error) return hata("Dosya geçmişe kaydedilemedi, tekrar deneyin.", 500);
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
