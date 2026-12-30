import { oturumZorunlu } from "@/lib/oturum";
import { Form } from "../form";
import { linkleriKaydet } from "./islemler";

export default async function Linkler() {
  await oturumZorunlu();
  return (
    <>
      <h1 className="text-xl font-semibold">Görsel linkleri</h1>
      <p className="mt-1 max-w-2xl text-sm text-stone-600">
        Mockup ZIP&apos;indeki görselleri, adlarını değiştirmeden Trendyol Görsel Kütüphanesi&apos;ne yükleyin. Linkleri buraya herhangi bir sırayla yapıştırın; birden çok tasarım bir arada olabilir. Her link dosya adından kendi tasarımına ve sırasına yerleşir.
      </p>
      <div className="mt-6 max-w-2xl rounded-md border border-stone-200 bg-white p-4">
        <Form islem={linkleriKaydet} dugmeler={[{ ad: "Önce kontrol et", deger: "kontrol" }, { ad: "Kaydet", deger: "kaydet" }]}>
          <label className="block text-sm">Linkler
            <textarea name="linkler" required rows={12} spellCheck={false} className="mt-1 block w-full rounded border border-stone-300 px-2 py-1.5 font-mono text-xs" />
          </label>
        </Form>
      </div>
    </>
  );
}
