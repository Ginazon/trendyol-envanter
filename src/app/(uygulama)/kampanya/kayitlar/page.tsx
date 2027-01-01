import { kampanyaVerisi } from "@/lib/kampanya-verisi";
import { oturumZorunlu } from "@/lib/oturum";
import { Kayitlar } from "./kayitlar";
import { Baslik } from "../ortak";

export default async function KayitlarSayfasi() {
  const { supabase } = await oturumZorunlu();
  const veri = await kampanyaVerisi(supabase);
  if (!veri) return <p role="alert" className="text-sm text-red-700">Veriler okunamadı.</p>;
  if (!veri.olculer.length) return <p className="text-sm">Henüz ölçü yok; Yedek sayfasından başlangıç verisini yükleyin.</p>;
  return (
    <>
      <Baslik secili="/kampanya/kayitlar" eksik={veri.eksik}>Hazırladığınız kampanya, kupon ve teklifler. Kararı işaretleyin: katıldığınız kampanyanın fiyatı, sonraki indirimin yasal önceki fiyat hesabına girer.</Baslik>
      <Kayitlar promosyonlar={veri.promosyonlar} simdi={veri.simdi} />
    </>
  );
}
