import { fiyatVerisi } from "@/lib/fiyat-verisi";
import { oturumZorunlu } from "@/lib/oturum";
import { para } from "@/lib/sayi";
import { Form } from "../form";
import { varsayilanMetinler } from "@/lib/trendyol/yukleme";
import { KargoYukle } from "./kargo";
import { metinleriKaydet, sabitBilgileriKaydet } from "./islemler";

export default async function Ayarlar() {
  const { supabase } = await oturumZorunlu();
  const [bilgiler, tarife, sablonlar, fiyat] = await Promise.all([
    supabase.from("sabit_bilgiler").select("anahtar, etiket, deger").order("sira"),
    supabase.from("kargo_tarifesi").select("firma, desi, ucret, gecerlilik").lte("desi", 60).order("desi"),
    supabase.from("ayarlar").select("deger").eq("anahtar", "metin_sablonlari").maybeSingle(),
    fiyatVerisi(supabase),
  ]);
  const metinler = { ...varsayilanMetinler, ...sablonlar.data?.deger };
  const desiler = [...new Set(tarife.data?.map((t) => t.desi))];
  const ucret = (firma: string, desi: number) => tarife.data?.find((t) => t.firma === firma && t.desi === desi)?.ucret ?? null;

  return (
    <>
      <h1 className="text-xl font-semibold">Ayarlar</h1>
      {(bilgiler.error || tarife.error || sablonlar.error) && <p role="alert" className="mt-4 text-sm text-red-700">Ayarlar okunamadı.</p>}
      <section className="mt-6 rounded-md border border-stone-200 bg-white p-4 text-sm">
        <h2 className="font-medium">Başlık ve açıklama şablonu</h2>
        <p className="mb-3 text-stone-600">Kullanılabilen alanlar: {"{marka} {ad} {tema} {renk}"}. Ölçü yazmayın; Trendyol aynı metni bütün ölçülerde gösterir. Kanıtlayamayacağınız ifade yazmayın.</p>
        <Form islem={metinleriKaydet} dugmeler={[{ ad: "Kaydet" }]}>
          <label className="block text-stone-600">Başlık (en çok 100 karakter)
            <input name="baslik" required defaultValue={metinler.baslik} className="mt-1 w-full rounded border border-stone-300 px-2 py-1 text-stone-900" />
          </label>
          <label className="mt-3 block text-stone-600">Açıklama
            <textarea name="aciklama" required rows={4} defaultValue={metinler.aciklama} className="mt-1 w-full rounded border border-stone-300 px-2 py-1 text-stone-900" />
          </label>
        </Form>
      </section>
      <div className="mt-6 grid items-start gap-8 lg:grid-cols-2">
        <section className="rounded-md border border-stone-200 bg-white p-4">
          <h2 className="mb-3 font-medium">Sabit bilgiler</h2>
          <Form islem={sabitBilgileriKaydet} dugmeler={[{ ad: "Kaydet" }]}>
            <div className="space-y-3 text-sm">
              {bilgiler.data?.map((b) => (
                <label key={b.anahtar} className="block text-stone-600">
                  {b.etiket}
                  <input name={b.anahtar} defaultValue={b.deger} className="mt-1 w-full rounded border border-stone-300 px-2 py-1 text-stone-900" />
                </label>
              ))}
            </div>
          </Form>
        </section>
        <section className="rounded-md border border-stone-200 bg-white p-4">
          <h2 className="font-medium">Kargo tarifesi</h2>
          <p className="mb-3 text-sm text-stone-600">KDV hariç, TL. İlk 60 desi gösterilir{tarife.data?.[0] && `; ${new Date(tarife.data[0].gecerlilik).toLocaleDateString("tr-TR", { timeZone: "UTC" })} tarihinden beri geçerli`}.</p>
          {fiyat && <KargoYukle ayar={fiyat.ayar} olculer={fiyat.olculer} gecerli={tarife.data?.[0]?.gecerlilik ?? null} bugun={new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" })} />}
          <div className="max-h-[32rem] overflow-y-auto">
            <table className="w-full text-right text-sm">
              <thead className="text-stone-500"><tr><th className="font-normal">Desi</th><th className="font-normal">TEX</th><th className="font-normal">Aras</th></tr></thead>
              <tbody>{desiler.map((d) => <tr key={d}><td>{d}</td><td>{para(ucret("TEX", d))}</td><td>{para(ucret("Aras", d))}</td></tr>)}</tbody>
            </table>
          </div>
        </section>
      </div>
    </>
  );
}
