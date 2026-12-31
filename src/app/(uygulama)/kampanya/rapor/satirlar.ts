import type { FiyatAyari } from "@/lib/fiyat";
import type { OlcuVerisi } from "@/lib/fiyat-verisi";
import { giderBul, type Promosyon } from "@/lib/kampanya";
import { kuponSonucu } from "@/lib/kupon";

/** Trendyol raporu olan kuponlar, en yeni başta. Kâr yalnızca kanvas tasarımına özel kuponda tahmin edilir: mağaza genelindekinde eski ürünler de satılır. */
export function kuponSatirlari({ ayar, olculer, promosyonlar }: { ayar: FiyatAyari; olculer: OlcuVerisi[]; promosyonlar: Promosyon[] }) {
  const giderler = olculer.flatMap((o) => {
    const gider = giderBul(o, o.istisna.komisyon ?? ayar.komisyon, ayar);
    return gider && o.fiyat !== null ? [{ ad: `${o.yukseklik} × ${o.en}`, fiyat: o.fiyat, gider }] : [];
  });
  return promosyonlar.flatMap((p) => (p.tur === "kupon" && p.ayrinti.rapor ? [{ p, rapor: p.ayrinti.rapor }] : [])).map((x, i) => ({ ...x, no: i + 1, sonuc: x.p.urunler.length ? kuponSonucu(x.rapor, giderler, ayar) : null }));
}
