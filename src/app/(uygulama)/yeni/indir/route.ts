import { oturumZorunlu } from "@/lib/oturum";
import { ortamAl, taslaklariAl } from "@/lib/trendyol/sablon";
import { sabitSorunlari, tasarimSatirlari, yuklemeDosyasi } from "@/lib/trendyol/yukleme";

const hata = (mesaj: string, status = 400) => new Response(mesaj, { status, headers: { "content-type": "text/plain; charset=utf-8" } });

/** Seçilen taslakların yeni ürün yükleme dosyası. Eksiği olan tasarım varsa dosya verilmez. */
export async function POST(request: Request) {
  const { supabase } = await oturumZorunlu();
  const secili = new Set((await request.formData()).getAll("id").map(String));
  if (!secili.size) return hata("Tasarım seçilmedi.");
  const [ortam, taslaklar] = await Promise.all([ortamAl(supabase), taslaklariAl(supabase)]);
  if (!ortam || !taslaklar) return hata("Veriler okunamadı, tekrar deneyin.", 500);

  const tasarimlar = taslaklar.filter((t) => secili.has(t.id));
  const sonuclar = tasarimlar.map((t) => ({ t, ...tasarimSatirlari(t, ortam) }));
  const sorunlar = [...sabitSorunlari(ortam).map((s) => `Sabit bilgiler: ${s}`), ...sonuclar.flatMap(({ t, sorunlar }) => sorunlar.map((s) => `${t.model_kodu}: ${s}`))];
  if (tasarimlar.length < secili.size) sorunlar.push("Seçilen tasarımlardan bazıları artık taslak değil; sayfayı yenileyin.");
  if (sorunlar.length) return hata(`Dosya hazırlanmadı:\n${sorunlar.join("\n")}`);

  const satirlar = sonuclar.flatMap((s) => s.satirlar);
  const dosya = yuklemeDosyasi(ortam.sablon, satirlar);
  const dosya_adi = `woodretro-yeni-urun-${new Date().toLocaleString("sv-SE", { timeZone: "Europe/Istanbul" }).replace(/[ :]/g, "-")}.xlsx`;
  const gecmis = await supabase.from("dosya_gecmisi").insert({ tur: "yeni_urun", dosya_adi, satir_sayisi: satirlar.length, ozet: { modeller: tasarimlar.map((t) => t.model_kodu) } });
  if (gecmis.error) return hata("Dosya geçmişe kaydedilemedi, tekrar deneyin.", 500);
  return new Response(new Uint8Array(dosya), {
    headers: {
      "content-type": "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet",
      "content-disposition": `attachment; filename="${dosya_adi}"`,
      "cache-control": "no-store",
    },
  });
}
