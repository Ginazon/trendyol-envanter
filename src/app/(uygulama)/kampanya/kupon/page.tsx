import { kampanyaVerisi } from "@/lib/kampanya-verisi";
import { oturumZorunlu } from "@/lib/oturum";
import { Kupon } from "./kupon";
import { Baslik } from "../ortak";

export default async function KuponSayfasi() {
  const { supabase } = await oturumZorunlu();
  const veri = await kampanyaVerisi(supabase);
  if (!veri) return <p role="alert" className="text-sm text-red-700">Veriler okunamadı.</p>;
  if (!veri.olculer.length) return <p className="text-sm">Henüz ölçü yok; Yedek sayfasından başlangıç verisini yükleyin.</p>;
  return (
    <>
      <Baslik secili="/kampanya/kupon" eksik={veri.eksik}>Kuponu Trendyol&apos;da açmadan önce burada deneyin: her ölçüde kalan kârı ve kuponun toplam yükünü gösterir. Adımlar Trendyol&apos;daki kupon ekranıyla aynıdır; kuponu orada siz açarsınız.</Baslik>
      <Kupon ayar={veri.ayar} olculer={veri.olculer} urunler={veri.urunler} promosyonlar={veri.promosyonlar} bugun={veri.bugun} />
    </>
  );
}
