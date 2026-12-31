import { oturumZorunlu } from "@/lib/oturum";
import { Sekmeler } from "../sekmeler";
import { BilgiGuncelleme } from "./bilgi";

export default async function Bilgi() {
  await oturumZorunlu();
  return (
    <>
      <h1 className="text-xl font-semibold">Trendyol güncelle</h1>
      <Sekmeler secili="/guncelle/bilgi" />
      <p className="mt-3 max-w-3xl text-sm text-stone-600">
        Trendyol&apos;dan yeni indirdiğiniz Ürünleriniz dosyasını seçin. Yayındaki kanvas tasarımlar listelenir; değiştirdiğiniz ürünler dosyaya girer. Başlık, açıklama ve görseller tasarımın bütün ölçülerinde ortaktır, bu yüzden metne ölçü yazmayın.
      </p>
      <BilgiGuncelleme />
    </>
  );
}
