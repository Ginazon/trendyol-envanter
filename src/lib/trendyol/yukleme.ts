import { strFromU8, strToU8, unzipSync, zipSync } from "fflate";
import * as XLSX from "xlsx";
import { desi } from "../desi.ts";
import { satisFiyati } from "../fiyat.ts";
import { dosyaKoku } from "../mockup/yerlesim.ts";

export { EN_UZUN_MODEL } from "../mockup/yerlesim.ts";
import { GORSEL_SAYISI } from "./linkler.ts";

/** Yeni ürünlerin model kodu: büyük harf, rakam ve tire. Barkodun başı da budur (K-42). */
export const modelKoduYap = (yazi: string) => dosyaKoku(yazi).toUpperCase();
const uc = (n: number) => String(n).padStart(3, "0");
export const barkodYap = (modelKodu: string, o: Olcu) => `${modelKodu}-${uc(o.yukseklik)}X${uc(o.en)}`;

export type Olcu = { yukseklik: number; en: number };
export type Metinler = { baslik: string; aciklama: string };
export const varsayilanMetinler: Metinler = {
  baslik: "{marka} {ad} Kanvas Tablo Modern Salon ve Yatak Odası Duvar Dekoru",
  aciklama:
    "{ad} kanvas tablo. Salon, yatak odası ve ofis duvarlarında kullanılabilir. 3 cm kalınlığında ahşap kasaya gerilidir, baskı kenarlarda devam eder. Çerçevesizdir. Ekran ayarlarına bağlı olarak renklerde küçük farklar görülebilir.",
};
export const EN_UZUN_BASLIK = 100;
const ortakAlanlar = ["marka", "ad", "tema", "renk"];
/** Ölçü yazılmaz: Trendyol başlığı ve açıklamayı modelin bütün ölçülerinde ortak kullanır (K-51). */
export const metinAlanlari: Record<keyof Metinler, string[]> = { baslik: ortakAlanlar, aciklama: ortakAlanlar };

export const bilinmeyenAlanlar = (sablon: string, izinli: string[]) =>
  [...sablon.matchAll(/\{([^{}]*)\}/g)].filter((m) => !izinli.includes(m[1])).map((m) => m[0]);

export const doldur = (sablon: string, d: Record<string, string>) =>
  sablon.replace(/\{([^{}]*)\}/g, (tam, ad: string) => d[ad] ?? tam).replace(/\s+/g, " ").trim();

const SAYFA = "xl/worksheets/sheet1.xml";
export type Sablon = { dosya: Uint8Array; sutunlar: string[]; secenekler: Record<string, string[]> };

/** Boş Trendyol şablonunu ve içindeki açılır menü değerlerini okur. */
export function sablonOku(dosya: Uint8Array): Sablon {
  const kitap = XLSX.read(dosya, { type: "array" });
  const satirlar = (ad: string) => XLSX.utils.sheet_to_json<(string | null)[]>(kitap.Sheets[ad], { header: 1, defval: null });
  const [basliklar, ...degerler] = satirlar("Urun_Ozellik_Bilgileri");
  return {
    dosya,
    sutunlar: satirlar(kitap.SheetNames[0])[0].map((h) => String(h).trim()),
    secenekler: Object.fromEntries(basliklar.map((ad, i) => [String(ad).trim(), degerler.flatMap((s) => (s[i] === null ? [] : [String(s[i])]))])),
  };
}

/** Ölçünün Trendyol listesindeki yazımı. Bazı ölçüler listede yalnızca ters yazılı, bazıları hiç yok (null). */
export function boyutYaz({ yukseklik, en }: Olcu, boyutlar: string[]) {
  return [`${yukseklik} x ${en}`, `${en} x ${yukseklik}`].find((b) => boyutlar.includes(b)) ?? null;
}

export type YeniTasarim = {
  model_kodu: string;
  ad: string;
  tema: string | null;
  renk: string | null;
  baslik: string | null;
  aciklama: string | null;
  /** Sırası görsel numarasıdır; boş metin o görselin linki yok demektir. */
  gorseller: string[];
  varyantlar: { barkod: string; istisna_fiyat: number | null; olcu: (Olcu & { fiyat: number | null }) | null }[];
};
export type Ortam = { sablon: Sablon; sabit: Record<string, string>; metinler: Metinler; paketKalinligi: number };
type Satir = Record<string, string | number>;

export const baslikYaz = (t: YeniTasarim, { sabit, metinler }: Ortam) =>
  doldur(t.baslik || metinler.baslik, { marka: sabit.marka ?? "", ad: t.ad, tema: t.tema ?? "", renk: t.renk ?? "" });

/** Sabit bilgilerde yükleme dosyasını engelleyen eksikler. */
export function sabitSorunlari({ sabit, sablon: { secenekler } }: Ortam) {
  const sorunlar: string[] = [];
  for (const [k, ad] of [["marka", "Marka"], ["uretici", "Üretici adı"], ["mail", "Üretici e-posta / KEP"], ["adres", "Üretici adresi"]]) if (!sabit[k]) sorunlar.push(`${ad} boş`);
  for (const [k, ad] of [["kat", "Kategori"], ["stok", "Stok adedi"], ["sevk", "Sevkiyat"], ["otv", "ÖTV"]]) if (!/^\d+$/.test(sabit[k] ?? "")) sorunlar.push(`${ad} tam sayı olmalı`);
  for (const [k, ad] of [["kdv", "KDV Oranı"], ["mensei", "Menşei"], ["mat", "Materyal"], ["cerceve", "Çerçeve Tipi"]]) if (!secenekler[ad]?.includes(sabit[k])) sorunlar.push(`${ad} Trendyol listesinde yok`);
  for (const [k, ad] of [["kutuOn", "Paket görseli ön"], ["kutuArka", "Paket görseli arka"], ["talimatImg", "Kullanım talimatı görseli"]]) if (sabit[k] && !sabit[k].startsWith("https://")) sorunlar.push(`${ad} https:// ile başlamalı`);
  return sorunlar;
}

/** Tasarımın yükleme satırları. Sorun varsa dosyaya girmemelidir. */
export function tasarimSatirlari(t: YeniTasarim, ortam: Ortam): { satirlar: Satir[]; sorunlar: string[] } {
  const { sabit, metinler, sablon: { secenekler }, paketKalinligi } = ortam;
  const sorunlar: string[] = [];
  const baslik = baslikYaz(t, ortam);
  if (baslik.length > EN_UZUN_BASLIK) sorunlar.push(`Başlık ${baslik.length} karakter, en çok ${EN_UZUN_BASLIK} olabilir`);
  if (!t.tema || !secenekler["Tema / Stil"].includes(t.tema)) sorunlar.push("Tema seçilmemiş");
  if (!t.renk || !secenekler["Web Color"].includes(t.renk)) sorunlar.push("Renk seçilmemiş");
  const linksiz = Array.from({ length: GORSEL_SAYISI }, (_, i) => i + 1).filter((n) => !t.gorseller[n - 1]);
  if (linksiz.length === GORSEL_SAYISI) sorunlar.push("Görsel linkleri yok");
  else if (linksiz.length) sorunlar.push(`Görsel linki yok: ${linksiz.join(", ")}`);
  if (t.gorseller.length > GORSEL_SAYISI || t.gorseller.some((g) => g && !g.startsWith("https://"))) sorunlar.push("Görsel linkleri hatalı");
  if (!t.varyantlar.length) sorunlar.push("Ölçü yok; seriyi seçip kaydedin");

  const satirlar = t.varyantlar.flatMap((v): Satir[] => {
    const boyut = v.olcu && boyutYaz(v.olcu, secenekler["Boyut/Ebat"]);
    if (!v.olcu || !boyut) {
      sorunlar.push(`${v.barkod}: ölçü Trendyol listesinde yok`);
      return [];
    }
    const fiyat = satisFiyati(v);
    if (!fiyat) {
      sorunlar.push(`${v.olcu.yukseklik}×${v.olcu.en}: fiyat girilmemiş`);
      return [];
    }
    const alanlar = { marka: sabit.marka, ad: t.ad, tema: t.tema ?? "", renk: t.renk ?? "" };
    return [{
      Barkod: v.barkod,
      "Model Kodu": t.model_kodu,
      Marka: sabit.marka,
      Kategori: Number(sabit.kat),
      "Para Birimi": "TRY",
      "Ürün Adı": baslik,
      // K-51 öncesinde kaydedilen şablonlarda {olcu} kalmış olabilir.
      "Ürün Açıklaması": doldur((t.aciklama || metinler.aciklama).replace(/\{olcu\}(\s*cm)?/g, ""), alanlar),
      "Piyasa Satış Fiyatı (KDV Dahil)": fiyat,
      "Trendyol'da Satılacak Fiyat (KDV Dahil)": fiyat,
      "Ürün Stok Adedi": Number(sabit.stok),
      "Stok Kodu": v.barkod,
      // Şablonda iki "Menşei" sütunu var, ikisi de dolar.
      Menşei: sabit.mensei,
      "KDV Oranı": Number(sabit.kdv),
      "ÖTV Oranı": Number(sabit.otv),
      Desi: desi(v.olcu.yukseklik, v.olcu.en, paketKalinligi),
      ...Object.fromEntries(t.gorseller.map((g, i) => [`Görsel ${i + 1}`, g])),
      "Sevkiyat Süresi": Number(sabit.sevk),
      "Boyut/Ebat": boyut,
      "Parça Sayısı": "1",
      "Üretici Adı": sabit.uretici,
      "Kullanım Talimatı/Uyarıları": sabit.talimat ?? "",
      "Paket Görseli (ön)": sabit.kutuOn ?? "",
      "Çerçeve Tipi": sabit.cerceve,
      "Üretici Mail Adresi": sabit.mail,
      "Paket Görseli (arka)": sabit.kutuArka ?? "",
      Materyal: sabit.mat,
      "Kullanım Talimatı": sabit.talimatImg ?? "",
      "Web Color": t.renk ?? "",
      "Tema / Stil": t.tema ?? "",
      Renk: t.renk ?? "",
      "Üretici Adres Bilgisi": sabit.adres,
    }];
  });
  return { satirlar, sorunlar };
}

export const xml = (s: string) =>
  s.replace(/[\x00-\x08\x0b\x0c\x0e-\x1f]/g, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");

/** Satırları şablona yazar; açılır menüler ve diğer sayfalar olduğu gibi kalır. */
export function yuklemeDosyasi({ dosya, sutunlar }: Sablon, satirlar: Satir[]): Uint8Array {
  const yabanci = [...new Set(satirlar.flatMap(Object.keys))].filter((ad) => !sutunlar.includes(ad));
  if (yabanci.length) throw new Error(`Şablonda olmayan sütun: ${yabanci.join(", ")}`);
  const govde = satirlar
    .map((satir, i) => {
      const hucreler = sutunlar.map((ad, j) => {
        const deger = satir[ad];
        if (deger === undefined || deger === "") return "";
        const adres = `${XLSX.utils.encode_col(j)}${i + 2}`;
        return typeof deger === "number" ? `<c r="${adres}"><v>${deger}</v></c>` : `<c r="${adres}" t="inlineStr"><is><t xml:space="preserve">${xml(deger)}</t></is></c>`;
      });
      return `<row r="${i + 2}">${hucreler.join("")}</row>`;
    })
    .join("");
  const parcalar = unzipSync(dosya);
  const sayfa = strFromU8(parcalar[SAYFA])
    .replace("</sheetData>", () => `${govde}</sheetData>`)
    .replace(/<dimension ref="[^"]*"\/>/, `<dimension ref="A1:${XLSX.utils.encode_col(sutunlar.length - 1)}${satirlar.length + 1}"/>`);
  return zipSync({ ...parcalar, [SAYFA]: strToU8(sayfa) });
}
