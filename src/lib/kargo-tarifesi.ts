import { FIRMALAR, type Firma } from "./fiyat.ts";

/** PDF'teki bir yazı parçası; x ve y sol alt köşesidir. */
export type Parca = { metin: string; x: number; y: number };
export type TarifeSatiri = { firma: Firma; desi: number; ucret: number };
export type Tarife = { gecerlilik: string | null; satirlar: TarifeSatiri[] };

export class TarifeHatasi extends Error {}

/** Trendyol'un PDF'inde Türkçe harfler kaybolabildiği için aylar tanınan parçalarından bulunur. */
const AYLAR = [/^oca/, /bat$/, /^mar/, /^nis/, /^may/, /^haz/, /^tem/, /ustos$/, /^eyl/, /^ek/, /^kas/, /^aral/];

function tarihBul(metin: string): string | null {
  for (const [, gun, ay, yil] of metin.matchAll(/(\d{1,2})\s+([^\s\d]+)\s+(20\d{2})/g)) {
    const no = AYLAR.findIndex((a) => a.test(ay.toLocaleLowerCase("tr")));
    if (no >= 0 && Number(gun) >= 1 && Number(gun) <= 31) return `${yil}-${String(no + 1).padStart(2, "0")}-${gun.padStart(2, "0")}`;
  }
  return null;
}

/** Trendyol'un "Güncel Kargo Fiyatları" PDF'inden TEX ve Aras sütunları. Tablo eksik veya bozuksa hiçbir şey döndürmez, hata verir. */
export function tarifeOku(sayfalar: Parca[][]): Tarife {
  const satirlar = new Map<string, TarifeSatiri>();
  for (const parcalar of sayfalar) {
    const baslik = parcalar.find((p) => /^desi/i.test(p.metin.trim()));
    if (!baslik) continue;
    const basliklar = parcalar.filter((p) => Math.abs(p.y - baslik.y) < 2);
    const sutun = (p: Parca) => basliklar.reduce((a, b) => (Math.abs(b.x - p.x) < Math.abs(a.x - p.x) ? b : a)).metin.trim();
    const sayilar = parcalar.filter((p) => p.y < baslik.y - 2 && /^\d+([.,]\d+)?$/.test(p.metin.trim()));
    for (const d of sayilar.filter((p) => Math.abs(p.x - baslik.x) < 3 && /^\d+$/.test(p.metin.trim()))) {
      for (const p of sayilar) {
        const firma = Math.abs(p.y - d.y) < 2 && FIRMALAR.find((f) => f === sutun(p));
        if (firma) satirlar.set(`${firma}|${Number(d.metin)}`, { firma, desi: Number(d.metin), ucret: Number(p.metin.replace(",", ".")) });
      }
    }
  }
  const liste = [...satirlar.values()].sort((a, b) => a.firma.localeCompare(b.firma) || a.desi - b.desi);
  const sorun = tarifeSorunu(liste);
  if (sorun) throw new TarifeHatasi(sorun);
  return { gecerlilik: tarihBul(sayfalar.flat().map((p) => p.metin).join(" ")), satirlar: liste };
}

/** Her firmada 0'dan başlayan, arada boşluk olmayan ve desi arttıkça ucuzlamayan bir liste beklenir. */
export function tarifeSorunu(satirlar: TarifeSatiri[]): string | null {
  for (const firma of FIRMALAR) {
    const liste = satirlar.filter((s) => s.firma === firma).sort((a, b) => a.desi - b.desi);
    if (liste.length <= 60) return `${firma} sütunu okunamadı; Trendyol'un güncel kargo fiyatları PDF'ini seçin.`;
    const bosluk = liste.findIndex((s, i) => s.desi !== i);
    if (bosluk >= 0) return `${firma} sütununda ${bosluk} desi eksik; tarife kaydedilmedi.`;
    const ters = liste.findIndex((s, i) => !(s.ucret > 0) || (i > 0 && s.ucret < liste[i - 1].ucret));
    if (ters >= 0) return `${firma} sütununda ${ters} desi fiyatı beklenmedik (${liste[ters].ucret}); tarife kaydedilmedi.`;
  }
  return null;
}
