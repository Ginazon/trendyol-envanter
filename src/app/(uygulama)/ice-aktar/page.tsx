import { oturumZorunlu } from "@/lib/oturum";
import { Form } from "../form";
import { iceAktar } from "./islemler";

export default async function IceAktar() {
  await oturumZorunlu();
  return (
    <>
      <h1 className="text-xl font-semibold">İçe aktar</h1>
      <p className="mt-1 max-w-2xl text-sm text-stone-600">
        Trendyol panelinden aynı anda indirdiğiniz iki dosyayı seçin. Yeni barkodlar eklenir; var olanların yalnızca Trendyol fiyatı, stoğu ve komisyonu yenilenir. Arşivlenmiş ürünler atlanır.
      </p>
      <div className="mt-6 max-w-2xl rounded-md border border-stone-200 bg-white p-4">
        <Form islem={iceAktar} dugmeler={[{ ad: "Önce kontrol et", deger: "kontrol" }, { ad: "İçe aktar", deger: "aktar" }]}>
          <div className="space-y-4 text-sm">
            <label className="block">Stok &amp; Fiyat dosyası<input type="file" name="stok" accept=".xlsx" required className="mt-1 block" /></label>
            <label className="block">Ürün listesi dosyası<input type="file" name="urun" accept=".xlsx" required className="mt-1 block" /></label>
          </div>
        </Form>
      </div>
    </>
  );
}
