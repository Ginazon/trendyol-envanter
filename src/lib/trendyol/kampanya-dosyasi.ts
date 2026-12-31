import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import * as XLSX from "xlsx";
import { DosyaHatasi } from "./ice-aktar.ts";

const SAYFA = "xl/worksheets/sheet1.xml";
const EN_COK = "İndirim Uygulanmadan Önceki Maksimum Fiyat";
const ONCEKI = "İndirim Uygulanmadan Önceki Fiyat";

export type KampanyaTeklifi = { enCok: number; uygun: boolean };
/** teklifler, kampanyalar ile aynı sıradadır. */
export type KampanyaDosyasi = { kampanyalar: { id: string; ad: string }[]; satirlar: { barkod: string; fiyat: number; teklifler: KampanyaTeklifi[] }[] };

function oku(dosya: Uint8Array) {
  let tablo: unknown[][];
  try {
    const kitap = XLSX.read(dosya, { type: "array" });
    tablo = XLSX.utils.sheet_to_json(kitap.Sheets[kitap.SheetNames[0]], { header: 1, defval: null, range: 0, blankrows: true });
  } catch {
    throw new DosyaHatasi("Dosya okunamadı; Trendyol'dan indirilen .xlsx dosyasını seçin.");
  }
  const metin = (h: unknown) => String(h ?? "").trim();
  const [ust = [], basliklar = []] = [tablo[0]?.map(metin), tablo[1]?.map(metin)];
  // Her kampanya yan yana iki sütundur: en yüksek fiyat ve doldurulacak fiyat. Adı birinci satırdadır, sonunda numarası vardır.
  const kampanyalar = basliklar.flatMap((b, i) => {
    if (b !== ONCEKI || basliklar[i - 1] !== EN_COK) return [];
    const ad = (ust[i - 1] || ust[i] || "").replace(/\s+/g, " ");
    const id = ad.match(/-\s*(\d+)$/)?.[1];
    if (!id) throw new DosyaHatasi(`Kampanya numarası okunamadı: "${ad}".`);
    return [{ id, ad: ad.replace(/\s*-\s*\d+$/, ""), sutun: i }];
  });
  const [barkodSutunu, fiyatSutunu] = ["Barkod", "Mevcut Satış Fiyatı"].map((ad) => basliklar.indexOf(ad));
  if (!kampanyalar.length || barkodSutunu < 0 || fiyatSutunu < 0) throw new DosyaHatasi("Bu bir kampanya katılım dosyası değil. Trendyol'un Kampanyalar ekranında kampanyaları seçip indirdiğiniz Excel'i kullanın.");
  if (new Set(kampanyalar.map((k) => k.id)).size !== kampanyalar.length) throw new DosyaHatasi("Aynı kampanya dosyada iki kez geçiyor.");

  const satirlar = tablo.slice(2).flatMap((s, i) => {
    const barkod = metin(s[barkodSutunu]);
    if (!barkod) return [];
    // Hücrede yazı varsa ("Uygun değil") o kampanyaya girilemez; boş veya sayıysa girilebilir.
    const teklifler = kampanyalar.map((k) => {
      const enCok = Number(metin(s[k.sutun - 1]) || NaN);
      return { enCok: enCok || 0, uygun: enCok > 0 && !Number.isNaN(Number(metin(s[k.sutun]))) };
    });
    return [{ sira: i + 3, barkod, fiyat: Number(s[fiyatSutunu]) || 0, teklifler }];
  });
  if (new Set(satirlar.map((s) => s.barkod)).size !== satirlar.length) throw new DosyaHatasi("Aynı barkod dosyada iki kez geçiyor.");
  return { kampanyalar, satirlar };
}

export function kampanyaOku(dosya: Uint8Array): KampanyaDosyasi {
  const { kampanyalar, satirlar } = oku(dosya);
  return { kampanyalar: kampanyalar.map(({ id, ad }) => ({ id, ad })), satirlar: satirlar.map(({ barkod, fiyat, teklifler }) => ({ barkod, fiyat, teklifler })) };
}

/** Seçilen ürünlerin "önceki fiyat" hücresini doldurur; dosyanın geri kalanına dokunmaz. Boş kalan ürün kampanyaya girmez. */
export function kampanyaYaz(dosya: Uint8Array, secim: Map<string, Map<string, number>>): { dosya: Uint8Array; satirSayisi: number } {
  const { kampanyalar, satirlar } = oku(dosya);
  const parcalar = unzipSync(dosya);
  let sayfa = strFromU8(parcalar[SAYFA]);
  const dolan = new Set<string>();
  for (const [id, urunler] of secim) {
    const sira = kampanyalar.findIndex((k) => k.id === id);
    if (sira < 0) throw new DosyaHatasi(`${id} numaralı kampanya dosyada yok.`);
    for (const [barkod, fiyat] of urunler) {
      const satir = satirlar.find((s) => s.barkod === barkod);
      const teklif = satir?.teklifler[sira];
      if (!satir || !teklif?.uygun) throw new DosyaHatasi(`${barkod} bu kampanyaya giremiyor.`);
      if (!(fiyat > 0) || fiyat > teklif.enCok) throw new DosyaHatasi(`${barkod}: fiyat en çok ${teklif.enCok} TL olabilir.`);
      const adres = `${XLSX.utils.encode_col(kampanyalar[sira].sutun)}${satir.sira}`;
      const hucre = new RegExp(`<c r="${adres}"([^>]*?)(?:/>|>[\\s\\S]*?</c>)`);
      if (!hucre.test(sayfa)) throw new Error(`Hücre bulunamadı: ${adres}`);
      sayfa = sayfa.replace(hucre, (_, nitelik: string) => `<c r="${adres}"${nitelik.replace(/ t="[^"]*"/, "")}><v>${fiyat}</v></c>`);
      dolan.add(barkod);
    }
  }
  return { dosya: zipSync({ ...parcalar, [SAYFA]: strToU8(sayfa) }), satirSayisi: dolan.size };
}
