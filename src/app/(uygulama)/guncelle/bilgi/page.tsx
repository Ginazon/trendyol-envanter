import Link from "next/link";
import { oturumZorunlu } from "@/lib/oturum";
import { zaman } from "@/lib/sayi";
import { bilgiVerisi } from "@/lib/trendyol/bilgi-verisi";
import { farkUygula } from "@/lib/trendyol/bilgi-farki";
import { Sekmeler } from "../sekmeler";
import { BilgiGuncelleme } from "./bilgi";

export default async function Bilgi() {
  const { supabase } = await oturumZorunlu();
  const veri = await bilgiVerisi(supabase);
  return (
    <>
      <h1 className="text-xl font-semibold">Trendyol güncelle</h1>
      <Sekmeler secili="/guncelle/bilgi" />
      <p className="mt-3 max-w-3xl text-sm text-stone-600">
        Değişiklikleri kaydedip biriktirebilirsiniz; hazır olunca hepsi tek Excel&apos;de iner, onu Trendyol&apos;a yüklersiniz. Başlık, açıklama ve görseller tasarımın bütün ölçülerinde ortaktır, bu yüzden metne ölçü yazmayın.
      </p>
      {veri && veri.aktarilmayan.length > 0 && <p className="mt-2 max-w-3xl text-sm text-amber-700">Elle onaylanan {veri.aktarilmayan.join(", ")} burada görünmez; bilgisini güncellemek için bir kez <Link href="/ice-aktar" className="underline">İçe aktarın</Link>.</p>}
      {!veri ? <p role="alert" className="mt-4 text-sm text-red-700">Ürünler okunamadı.</p>
        : !veri.tarih ? <p className="mt-4 text-sm">Yayında kanvas ürün yok. Önce <Link href="/ice-aktar" className="underline">İçe aktar</Link> sayfasını kullanın.</p>
        : <>
            <p className="mt-2 max-w-3xl text-sm text-stone-600">
              Trendyol&apos;dan son içe aktarma: {zaman(veri.tarih)}. Trendyol panelinde elle değişiklik yaptıysanız önce <Link href="/ice-aktar" className="underline">İçe aktarın</Link>; yoksa dosya eski bilgiyi geri yazar.
            </p>
            <BilgiGuncelleme trendyol={veri.liste} kayit={veri.liste.map((u) => farkUygula(u, veri.bekleyenler[u.model]))} />
          </>}
    </>
  );
}
