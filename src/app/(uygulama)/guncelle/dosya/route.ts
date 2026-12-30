import { oturumZorunlu } from "@/lib/oturum";
import { DosyaHatasi } from "@/lib/trendyol/ice-aktar";
import { degisimBul, islemMi, silmeDosyasi, stokFiyatYaz } from "@/lib/trendyol/stok-fiyat";
import { karsilastir } from "../ortak";

/** Seçilen işlemlere göre stok ve fiyat dosyasını veya silme dosyasını verir. */
export async function POST(request: Request) {
  const { supabase } = await oturumZorunlu();
  const form = await request.formData();
  const hata = (mesaj: string, status = 400) => Response.json({ hata: mesaj }, { status });
  let secim: Record<string, unknown>;
  try {
    secim = JSON.parse(String(form.get("islemler")));
  } catch {
    return hata("Geçersiz istek.");
  }
  try {
    const [{ dosya, satirlar }, stok] = await Promise.all([karsilastir(supabase, form), supabase.from("sabit_bilgiler").select("deger").eq("anahtar", "stok").maybeSingle()]);
    const acikStok = Number(stok.data?.deger);
    if (!Number.isInteger(acikStok) || acikStok <= 0) return hata("Ayarlar'daki stok adedi sıfırdan büyük tam sayı olmalı.");
    const secili = satirlar.flatMap((s) => {
      const islem = Object.hasOwn(secim, s.model) ? secim[s.model] : null;
      return islemMi(islem) && islem !== "yok" ? [{ ...s, islem }] : [];
    });

    const silme = form.get("tur") === "sil";
    const silinecek = secili.filter((s) => s.islem === "sil").map((s) => s.barkod);
    const sonuc = silme
      ? { dosya: silmeDosyasi(silinecek), satirSayisi: silinecek.length }
      : stokFiyatYaz(dosya, new Map(secili.map((s) => [s.barkod, degisimBul(s.islem, s.sistemFiyati, acikStok)])));
    if (!sonuc.satirSayisi) return hata("Değişen satır yok.");

    const zaman = new Date().toLocaleString("sv-SE", { timeZone: "Europe/Istanbul" }).replace(/[ :]/g, "-");
    const dosya_adi = `woodretro-${silme ? "silme" : "stok-fiyat"}-${zaman}.xlsx`;
    const ozet = { islemler: Object.fromEntries(secili.filter((s) => (s.islem === "sil") === silme).map((s) => [s.model, s.islem])) };
    const gecmis = await supabase.from("dosya_gecmisi").insert({ tur: silme ? "silme" : "stok_fiyat", dosya_adi, satir_sayisi: sonuc.satirSayisi, ozet });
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
