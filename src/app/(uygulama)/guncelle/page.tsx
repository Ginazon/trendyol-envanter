import { oturumZorunlu } from "@/lib/oturum";
import { Sekmeler } from "./sekmeler";
import { Guncelleme } from "./guncelleme";

export default async function Guncelle() {
  await oturumZorunlu();
  return (
    <>
      <h1 className="text-xl font-semibold">Trendyol güncelle</h1>
      <Sekmeler secili="/guncelle" />
      <p className="mt-1 max-w-3xl text-sm text-stone-600">
        Trendyol&apos;dan yeni indirdiğiniz Stok &amp; Fiyat dosyasını seçin. Sistemle farklar listelenir; inen dosyada yalnızca değişen fiyat ve stok hücreleri yazılır, diğer ürünler dosyaya girmez.
      </p>
      <Guncelleme />
    </>
  );
}
