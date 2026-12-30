import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import * as XLSX from "xlsx";
import { DosyaHatasi, FIYAT, STOK } from "./ice-aktar.ts";

const SAYFA = "xl/worksheets/sheet1.xml";
export type StokSatiri = { sira: number; barkod: string; model: string; ad: string; fiyat: number; stok: number };
type Okunan = { satirlar: StokSatiri[]; baslikSirasi: number; fiyatSutunu: string; stokSutunu: string };

/** Trendyol'dan indirilen Stok & Fiyat dosyasını Excel satır numaralarıyla okur. */
export function stokFiyatOku(dosya: Uint8Array): Okunan {
  let tablo: unknown[][];
  try {
    const kitap = XLSX.read(dosya, { type: "array" });
    // range: 0 ve blankrows, sıra numarasının Excel satırıyla aynı kalmasını sağlar.
    tablo = XLSX.utils.sheet_to_json(kitap.Sheets[kitap.SheetNames[0]], { header: 1, defval: null, range: 0, blankrows: true });
  } catch {
    throw new DosyaHatasi("Dosya okunamadı; Trendyol'dan indirilen .xlsx dosyasını seçin.");
  }
  const b = tablo.slice(0, 10).findIndex((s) => ["Barkod", "Model Kodu", FIYAT, STOK].every((ad) => s.includes(ad)));
  if (b < 0) throw new DosyaHatasi("Bu bir Stok & Fiyat dosyası değil.");
  const sutun = (ad: string) => tablo[b].indexOf(ad);
  const satirlar = tablo.slice(b + 1).flatMap((s, i): StokSatiri[] => {
    const barkod = String(s[sutun("Barkod")] ?? "").trim();
    if (!barkod) return [];
    const [fiyat, stok] = [s[sutun(FIYAT)], s[sutun(STOK)]];
    if (typeof fiyat !== "number" || typeof stok !== "number") throw new DosyaHatasi(`${barkod}: fiyat veya stok sayı değil.`);
    return [{ sira: b + 2 + i, barkod, model: String(s[sutun("Model Kodu")] ?? "").trim(), ad: String(s[sutun("Ürün Adı")] ?? ""), fiyat, stok }];
  });
  if (new Set(satirlar.map((s) => s.barkod)).size < satirlar.length) throw new DosyaHatasi("Dosyada aynı barkod iki kez geçiyor.");
  return { satirlar, baslikSirasi: b + 1, fiyatSutunu: XLSX.utils.encode_col(sutun(FIYAT)), stokSutunu: XLSX.utils.encode_col(sutun(STOK)) };
}

export type Degisim = { fiyat?: number; stok?: number };

/** Trendyol'un kendi dosyasında yalnızca değişen fiyat ve stok hücrelerini yazar; değişmeyen satırlar çıkarılır. */
export function stokFiyatYaz(dosya: Uint8Array, degisimler: Map<string, Degisim>): { dosya: Uint8Array; satirSayisi: number } {
  const { satirlar, baslikSirasi, fiyatSutunu, stokSutunu } = stokFiyatOku(dosya);
  const degisen = new Map(
    satirlar.flatMap((s) => {
      const { fiyat = s.fiyat, stok = s.stok } = degisimler.get(s.barkod) ?? {};
      return fiyat === s.fiyat && stok === s.stok ? [] : [[s.sira, { fiyat, stok }] as const];
    }),
  );
  let son = baslikSirasi;
  const parcalar = unzipSync(dosya);
  const sayfa = strFromU8(parcalar[SAYFA])
    .replace(/<row r="(\d+)"[^>]*?(?:\/>|>[\s\S]*?<\/row>)/g, (satir, no: string) => {
      if (Number(no) <= baslikSirasi) return satir;
      const yeni = degisen.get(Number(no));
      if (!yeni) return "";
      let metin = satir;
      for (const [sutun, deger] of [[fiyatSutunu, yeni.fiyat], [stokSutunu, yeni.stok]] as const) {
        const hucre = new RegExp(`(<c r="${sutun}${no}"[^>]*><v>)[^<]*(</v></c>)`);
        if (!hucre.test(metin)) throw new Error(`Hücre bulunamadı: ${sutun}${no}`);
        metin = metin.replace(hucre, `$1${deger}$2`);
      }
      son++;
      return metin.replace(`<row r="${no}"`, `<row r="${son}"`).replace(new RegExp(`(<c r="[A-Z]+)${no}"`, "g"), `$1${son}"`);
    });
  if (son - baslikSirasi !== degisen.size) throw new Error("Satırlar dosyaya yazılamadı.");
  const bitti = sayfa.replace(/(<(?:dimension|autoFilter) ref="[A-Z]+\d+:[A-Z]+)\d+"/g, `$1${son}"`);
  return { dosya: zipSync({ ...parcalar, [SAYFA]: strToU8(bitti) }), satirSayisi: degisen.size };
}

/** Trendyol'un silme şablonu: tek sütun, başlığı Barkod. */
export function silmeDosyasi(barkodlar: string[]): Uint8Array {
  const kitap = XLSX.utils.book_new(XLSX.utils.aoa_to_sheet([["Barkod"], ...barkodlar.map((b) => [b])]), "Sheet1");
  return new Uint8Array(XLSX.write(kitap, { type: "array", bookType: "xlsx" }));
}

const ISLEMLER = ["yok", "fiyat", "kapat", "ac", "sil"] as const;
export type Islem = (typeof ISLEMLER)[number];
export const islemMi = (x: unknown): x is Islem => ISLEMLER.some((i) => i === x);

export const degisimBul = (islem: Islem, sistemFiyati: number | null, acikStok: number): Degisim =>
  islem === "kapat" ? { stok: 0 } : islem === "ac" ? { stok: acikStok } : islem === "fiyat" && sistemFiyati !== null ? { fiyat: sistemFiyati } : {};
