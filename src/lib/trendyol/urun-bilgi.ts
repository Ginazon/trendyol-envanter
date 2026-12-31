import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import * as XLSX from "xlsx";
import { DosyaHatasi } from "./ice-aktar.ts";
import { GORSEL_SAYISI, gorselSorunu } from "./linkler.ts";
import { EN_UZUN_BASLIK, xml } from "./yukleme.ts";

const SAYFA = "xl/worksheets/sheet1.xml";
const gorselSutunlari = Array.from({ length: GORSEL_SAYISI }, (_, i) => `Görsel ${i + 1}`);
const SUTUNLAR = ["Barkod", "Model Kodu", "Ürün Adı", "Ürün Açıklaması", "Desi", ...gorselSutunlari];

export type Bilgi = { baslik: string; aciklama: string; gorseller: string[] };
export type BilgiModeli = Bilgi & { model: string; satirlar: { sira: number; barkod: string; desi: number }[] };

/** Trendyol açıklamayı cümle cümle ayırıp HTML kaçışlarıyla verir; geri yüklerken düz metne çevrilir. */
export const aciklamaDuzelt = (metin: string) =>
  metin
    .replace(/&quot;/g, '"').replace(/&#0*39;|&apos;/g, "'").replace(/&nbsp;/g, " ").replace(/&lt;/g, "<").replace(/&gt;/g, ">").replace(/&amp;/g, "&")
    .replace(/([.!?])\s*;/g, "$1").replace(/\s+/g, " ").trim();

function oku(dosya: Uint8Array) {
  let tablo: unknown[][];
  try {
    const kitap = XLSX.read(dosya, { type: "array" });
    tablo = XLSX.utils.sheet_to_json(kitap.Sheets[kitap.SheetNames[0]], { header: 1, defval: null, range: 0, blankrows: true });
  } catch {
    throw new DosyaHatasi("Dosya okunamadı; Trendyol'dan indirilen .xlsx dosyasını seçin.");
  }
  const basliklar = (tablo[0] ?? []).map((h) => String(h ?? "").trim());
  if (!SUTUNLAR.every((ad) => basliklar.includes(ad))) throw new DosyaHatasi("Bu bir ürün listesi (Ürünleriniz) dosyası değil.");
  const modeller = new Map<string, BilgiModeli>();
  tablo.slice(1).forEach((s, i) => {
    const al = (ad: string) => String(s[basliklar.indexOf(ad)] ?? "").trim();
    if (!al("Barkod")) return;
    const m = modeller.get(al("Model Kodu")) ?? { model: al("Model Kodu"), baslik: al("Ürün Adı"), aciklama: aciklamaDuzelt(al("Ürün Açıklaması")), gorseller: gorselSutunlari.map(al), satirlar: [] };
    m.satirlar.push({ sira: i + 2, barkod: al("Barkod"), desi: Number(al("Desi")) || 0 });
    modeller.set(m.model, m);
  });
  return { modeller, sutun: (ad: string) => XLSX.utils.encode_col(basliklar.indexOf(ad)) };
}

/** İçe aktarmada saklanan satırlardan "Ürünleriniz" dosyasını yeniden kurar; sablon, dosyanın boş halidir (K-59). */
export function urunDosyasiKur(sablon: Uint8Array, kayitlar: Record<string, string | number>[]): Uint8Array {
  const parcalar = unzipSync(sablon);
  const kitap = XLSX.read(sablon, { type: "array" });
  const basliklar = XLSX.utils.sheet_to_json<string[]>(kitap.Sheets[kitap.SheetNames[0]], { header: 1 })[0].map((h) => String(h).trim());
  const satirlar = kayitlar.map((k, i) => {
    const hucreler = basliklar.map((ad, s) => `<c r="${XLSX.utils.encode_col(s)}${i + 2}" t="inlineStr"><is><t xml:space="preserve">${xml(String(k[ad] ?? ""))}</t></is></c>`);
    return `<row r="${i + 2}">${hucreler.join("")}</row>`;
  });
  const sayfa = strFromU8(parcalar[SAYFA]).replace("</sheetData>", () => `${satirlar.join("")}</sheetData>`);
  return zipSync({ ...parcalar, [SAYFA]: strToU8(sayfa) });
}

/** Trendyol'dan indirilen "Ürünleriniz" dosyasındaki modeller; metin ve görseller modelin ilk satırından alınır. */
export const urunBilgiOku = (dosya: Uint8Array): BilgiModeli[] => [...oku(dosya).modeller.values()];

export function bilgiSorunu(eski: Bilgi, yeni: Bilgi): string | null {
  // Yayındaki eski başlık sınırdan uzun olabilir; değiştirilmedikçe engel olmaz.
  if (yeni.baslik !== eski.baslik && (!yeni.baslik || yeni.baslik.length > EN_UZUN_BASLIK)) return `başlık 1-${EN_UZUN_BASLIK} karakter olmalı`;
  if (!yeni.aciklama) return "açıklama boş olamaz";
  const silinen = eski.gorseller.findIndex((g, i) => g && !yeni.gorseller[i]);
  if (silinen >= 0) return `görsel ${silinen + 1} boş bırakılamaz, yerine yeni link yazın`;
  return gorselSorunu(yeni.gorseller);
}

/** Dosyada yalnızca seçilen modelleri bırakır; değişen metin, görsel ve desi hücrelerini yazar. */
export function urunBilgiYaz(dosya: Uint8Array, degisimler: Map<string, Bilgi>, desiler: Map<string, number>): { dosya: Uint8Array; satirSayisi: number } {
  const { modeller, sutun } = oku(dosya);
  const yazilacak = new Map<number, [string, string][]>();
  for (const [model, yeni] of degisimler) {
    const eski = modeller.get(model);
    if (!eski) throw new DosyaHatasi(`${model} dosyada yok.`);
    // Açıklama her zaman yazılır: dosyadaki hali Trendyol'un kaçış karakterlerini taşır.
    const ortak: [string, string][] = [["Ürün Açıklaması", yeni.aciklama]];
    if (yeni.baslik !== eski.baslik) ortak.push(["Ürün Adı", yeni.baslik]);
    gorselSutunlari.forEach((ad, i) => yeni.gorseller[i] !== eski.gorseller[i] && ortak.push([ad, yeni.gorseller[i]]));
    for (const s of eski.satirlar) {
      const desi = desiler.get(s.barkod);
      yazilacak.set(s.sira, desi && desi !== s.desi ? [...ortak, ["Desi", desi.toFixed(1)]] : ortak);
    }
  }
  let son = 1;
  const parcalar = unzipSync(dosya);
  const sayfa = strFromU8(parcalar[SAYFA])
    .replace(/<row r="(\d+)"[^>]*?(?:\/>|>[\s\S]*?<\/row>)\s*/g, (satir, no: string) => {
      if (no === "1") return satir;
      const hucreler = yazilacak.get(Number(no));
      if (!hucreler) return "";
      let metin = satir;
      for (const [ad, deger] of hucreler) {
        const adres = `${sutun(ad)}${no}`;
        const hucre = new RegExp(`<c r="${adres}"([^>]*?)(?:/>|>[\\s\\S]*?</c>)`);
        if (!hucre.test(metin)) throw new Error(`Hücre bulunamadı: ${adres}`);
        metin = metin.replace(hucre, (_, nitelik: string) => `<c r="${adres}"${nitelik.replace(/ t="[^"]*"/, "")} t="inlineStr"><is><t xml:space="preserve">${xml(deger)}</t></is></c>`);
      }
      son++;
      return metin.replace(`<row r="${no}"`, `<row r="${son}"`).replace(new RegExp(`(<c r="[A-Z]+)${no}"`, "g"), `$1${son}"`);
    })
    // Satırlar kaydığı için ürün linklerinin tıklanabilirliği kaldırılır; metinleri hücrede kalır.
    .replace(/<hyperlinks>[\s\S]*?<\/hyperlinks>/, "")
    .replace(/(<dimension ref="[A-Z]+\d+:[A-Z]+)\d+"/, `$1${son}"`);
  if (son - 1 !== yazilacak.size) throw new Error("Satırlar dosyaya yazılamadı.");
  delete parcalar["xl/worksheets/_rels/sheet1.xml.rels"];
  return { dosya: zipSync({ ...parcalar, [SAYFA]: strToU8(sayfa) }), satirSayisi: yazilacak.size };
}
