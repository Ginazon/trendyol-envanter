import { kampanyaVerisi } from "@/lib/kampanya-verisi";
import { oturumZorunlu } from "@/lib/oturum";
import { Hesaplayici } from "./hesaplayici";
import { Baslik } from "./ortak";

export default async function Kampanya() {
  const { supabase } = await oturumZorunlu();
  const veri = await kampanyaVerisi(supabase);
  if (!veri) return <p role="alert" className="text-sm text-red-700">Veriler okunamadı.</p>;
  if (!veri.olculer.length) return <p className="text-sm">Henüz ölçü yok; Yedek sayfasından başlangıç verisini yükleyin.</p>;
  return (
    <>
      <Baslik secili="/kampanya" eksik={veri.eksik}>Trendyol&apos;un teklif ettiği fiyat ve komisyonu yazın; kârınızı ve indirimin yasal kurala göre gerçek oranını görün. Hiçbir fiyatı değiştirmez.</Baslik>
      <Hesaplayici ayar={veri.ayar} olculer={veri.olculer} urunler={veri.urunler} promosyonlar={veri.promosyonlar} bugun={veri.bugun} />
    </>
  );
}
