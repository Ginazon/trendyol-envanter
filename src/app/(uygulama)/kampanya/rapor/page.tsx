import { kampanyaVerisi } from "@/lib/kampanya-verisi";
import { oturumZorunlu } from "@/lib/oturum";
import { Baslik } from "../ortak";
import { Rapor } from "./rapor";
import { kuponSatirlari } from "./satirlar";

export default async function RaporSayfasi() {
  const { supabase } = await oturumZorunlu();
  const veri = await kampanyaVerisi(supabase);
  if (!veri) return <p role="alert" className="text-sm text-red-700">Veriler okunamadı.</p>;
  return (
    <>
      <Baslik secili="/kampanya/rapor" eksik={veri.eksik}>Trendyol&apos;un kupon raporlarını yükleyin; kuponların size ne kazandırdığını görün ve yapay zekâya yorumlatın. Raporu haftada bir yenilemek yeter.</Baslik>
      <Rapor satirlar={kuponSatirlari(veri)} />
    </>
  );
}
