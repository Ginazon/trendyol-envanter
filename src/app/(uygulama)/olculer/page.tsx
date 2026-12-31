import { fiyatVerisi } from "@/lib/fiyat-verisi";
import { oturumZorunlu } from "@/lib/oturum";
import { KarTablosu } from "./kar-tablosu";

export default async function Olculer() {
  const { supabase } = await oturumZorunlu();
  const veri = await fiyatVerisi(supabase);
  return (
    <>
      <h1 className="text-xl font-semibold">Fiyat ve kâr</h1>
      <p className="mt-1 max-w-3xl text-sm text-stone-600">
        Rakamları değiştirdikçe kâr anında yenilenir; Kaydet&apos;e basana kadar hiçbir şey değişmez. Satış fiyatı KDV dahildir ve bu ölçüdeki bütün tasarımlara uygulanır; Trendyol&apos;a geçmesi için Trendyol güncelle sayfasından Excel indirin.
      </p>
      {!veri && <p role="alert" className="mt-4 text-sm text-red-700">Ölçüler okunamadı.</p>}
      {veri?.olculer.length === 0 && <p className="mt-4 text-sm">Henüz ölçü yok; Yedek sayfasından başlangıç verisini yükleyin.</p>}
      {veri && veri.olculer.length > 0 && <KarTablosu ayar={veri.ayar} olculer={veri.olculer} />}
    </>
  );
}
