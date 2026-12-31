import { desi } from "@/lib/desi";
import { oturumZorunlu } from "@/lib/oturum";
import { DosyaHatasi } from "@/lib/trendyol/ice-aktar";
import { type Bilgi, type BilgiModeli, bilgiSorunu, urunBilgiOku, urunBilgiYaz } from "@/lib/trendyol/urun-bilgi";

type Kayit = { id: string; model_kodu: string; gorseller: string[]; varyantlar: { barkod: string; olcu: { yukseklik: number; en: number } | null }[] };
export type BilgiSatiri = Bilgi & Pick<BilgiModeli, "model"> & { varyant: number; desiFarki: number };

const metin = (x: unknown) => (typeof x === "string" ? x.replace(/\s+/g, " ").trim() : "");

/** Dosyadaki kanvas tasarımları listeler; "degisimler" gönderilirse güncelleme dosyasını verir. */
export async function POST(request: Request) {
  const { supabase } = await oturumZorunlu();
  const form = await request.formData();
  const hata = (mesaj: string, status = 400) => Response.json({ hata: mesaj }, { status });
  const yuklenen = form.get("dosya");
  if (!(yuklenen instanceof File) || !yuklenen.size) return hata("Ürünleriniz dosyasını seçin.");
  try {
    const dosya = new Uint8Array(await yuklenen.arrayBuffer());
    const [tasarimlar, paket] = await Promise.all([
      supabase.from("tasarimlar").select("id, model_kodu, gorseller, varyantlar(barkod, olcu:olculer(yukseklik, en))").neq("durum", "beklemede"),
      supabase.from("ayarlar").select("deger").eq("anahtar", "paket_kalinligi_cm").maybeSingle(),
    ]);
    if (tasarimlar.error || paket.error) return hata("Ürünler okunamadı, tekrar deneyin.", 500);
    const kayitlar = tasarimlar.data as unknown as Kayit[];
    const modeller = urunBilgiOku(dosya).filter((m) => kayitlar.some((k) => k.model_kodu === m.model));
    const kalinlik = Number(paket.data?.deger ?? 5);
    const desiler = new Map(kayitlar.flatMap((k) => k.varyantlar.flatMap((v) => (v.olcu ? [[v.barkod, desi(v.olcu.yukseklik, v.olcu.en, kalinlik)] as const] : []))));

    const istenen = form.get("degisimler");
    if (typeof istenen !== "string") {
      return Response.json(modeller.map(({ satirlar, ...m }): BilgiSatiri => ({ ...m, varyant: satirlar.length, desiFarki: satirlar.filter((s) => (desiler.get(s.barkod) ?? s.desi) !== s.desi).length })));
    }

    let ham: unknown;
    try {
      ham = JSON.parse(istenen);
    } catch {
      return hata("Geçersiz istek.");
    }
    const degisimler = new Map<string, Bilgi>();
    for (const x of Array.isArray(ham) ? ham : []) {
      const eski = modeller.find((m) => m.model === x?.model);
      if (!eski) return hata("Seçilen ürün dosyada yok.");
      const yeni = { baslik: metin(x.baslik), aciklama: metin(x.aciklama), gorseller: eski.gorseller.map((_, i) => metin(x.gorseller?.[i])) };
      const sorun = bilgiSorunu(eski, yeni);
      if (sorun) return hata(`${eski.model}: ${sorun}`);
      degisimler.set(eski.model, yeni);
    }
    if (!degisimler.size) return hata("Dosyaya girecek ürün seçilmedi.");
    const sonuc = urunBilgiYaz(dosya, degisimler, desiler);

    // Değişen linkler ve metinler sistemdeki kayda da işlenir; değişmeyen link kutularına dokunulmaz.
    for (const [model, yeni] of degisimler) {
      const eski = modeller.find((m) => m.model === model)!;
      const kayit = kayitlar.find((k) => k.model_kodu === model)!;
      const gorseller = yeni.gorseller.map((g, i) => (g !== eski.gorseller[i] ? g : (kayit.gorseller[i] ?? "")));
      const { error } = await supabase.from("tasarimlar").update({ baslik: yeni.baslik, aciklama: yeni.aciklama, gorseller: gorseller.some(Boolean) ? gorseller : [] }).eq("id", kayit.id);
      if (error) return hata("Değişiklikler sisteme kaydedilemedi, tekrar deneyin.", 500);
    }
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
