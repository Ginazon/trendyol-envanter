import { kampanyaVerisi } from "@/lib/kampanya-verisi";
import { oturumZorunlu } from "@/lib/oturum";
import { Katilim } from "./katilim";
import { Baslik } from "../ortak";

export default async function KatilimSayfasi() {
  const { supabase } = await oturumZorunlu();
  const veri = await kampanyaVerisi(supabase);
  if (!veri) return <p role="alert" className="text-sm text-red-700">Veriler okunamadı.</p>;
  if (!veri.olculer.length) return <p className="text-sm">Henüz ölçü yok; Yedek sayfasından başlangıç verisini yükleyin.</p>;
  return (
    <>
      <Baslik secili="/kampanya/katilim" eksik={veri.eksik}>Trendyol&apos;un Kampanyalar ekranında en çok 3 kampanya seçip indirdiğiniz Excel&apos;i yükleyin. Kâra göre ürün seçin; inen dosyayı Trendyol&apos;da aynı ekrandan geri yükleyin.</Baslik>
      <Katilim ayar={veri.ayar} olculer={veri.olculer} urunler={veri.urunler} promosyonlar={veri.promosyonlar} bugun={veri.bugun} />
    </>
  );
}
