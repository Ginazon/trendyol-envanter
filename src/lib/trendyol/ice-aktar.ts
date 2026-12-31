import * as XLSX from "xlsx";

export type Satir = {
  barkod: string;
  model_kodu: string;
  stok_kodu: string | null;
  baslik: string;
  aciklama: string | null;
  marka: string | null;
  kategori: string | null;
  renk: string | null;
  boyut: string | null;
  yukseklik: number | null;
  en: number | null;
  kanvas: boolean;
  fiyat: number;
  stok: number;
  komisyon: number | null;
  link: string | null;
  gorseller: string[];
  kaynak: { stok_fiyat: Kayit; urun_listesi: Kayit };
};
type Kayit = Record<string, string | number>;

export type Olcu = { yukseklik: number; en: number };

export class DosyaHatasi extends Error {}

export const FIYAT = "Trendyol Satış Fiyatı (TSF) (KDV Dahil)";
export const STOK = "Ürün Stok Adedi";

function kayitlar(veri: Uint8Array, dosya: string, zorunlu: string[]): Kayit[] {
  let tablo: (string | number | null)[][];
  try {
    const kitap = XLSX.read(veri, { type: "array" });
    tablo = XLSX.utils.sheet_to_json(kitap.Sheets[kitap.SheetNames[0]], { header: 1, raw: true, defval: null });
  } catch {
    throw new DosyaHatasi(`${dosya} okunamadı; Trendyol'dan indirilen .xlsx dosyasını seçin.`);
  }
  // Başlık satırı Stok & Fiyat dosyasında üçüncü, ürün listesinde birinci satırdadır.
  const sira = tablo.slice(0, 10).findIndex((satir) => zorunlu.every((ad) => satir.some((h) => String(h ?? "").trim() === ad)));
  if (sira < 0) throw new DosyaHatasi(`${dosya} beklenen sütunları içermiyor: ${zorunlu.join(", ")}.`);

  const basliklar = tablo[sira].map((h) => String(h ?? "").trim());
  return tablo.slice(sira + 1).flatMap((satir) => {
    const kayit: Kayit = {};
    basliklar.forEach((ad, i) => {
      const deger = satir[i];
      if (ad && deger !== null && deger !== undefined && deger !== "") kayit[ad] = deger;
    });
    return Object.keys(kayit).length ? [kayit] : [];
  });
}

const metin = (kayit: Kayit, ad: string) => (kayit[ad] === undefined ? null : String(kayit[ad]).trim() || null);

function sayi(kayit: Kayit, ad: string, barkod: string) {
  const deger = kayit[ad];
  const sonuc = typeof deger === "number" ? deger : Number(deger ?? NaN);
  if (!Number.isFinite(sonuc) || sonuc < 0) throw new DosyaHatasi(`${barkod}: "${ad}" sayı değil.`);
  return sonuc;
}

function barkodaGore(liste: Kayit[], dosya: string) {
  const harita = new Map<string, Kayit>();
  liste.forEach((kayit, i) => {
    const barkod = metin(kayit, "Barkod");
    if (!barkod) throw new DosyaHatasi(`${dosya}: ${i + 1}. üründe barkod yok.`);
    if (harita.has(barkod)) throw new DosyaHatasi(`${dosya}: ${barkod} barkodu iki kez geçiyor.`);
    harita.set(barkod, kayit);
  });
  return harita;
}

/**
 * "Stok & Fiyat" ve "Ürün listesi" dosyalarını barkoda göre birleştirir.
 * Bir model, adında "kanvas tablo" geçiyor ve bütün boyutları sistemdeki ölçülerdense kanvas sayılır;
 * eski ürünlerin bazılarının adında da "kanvas" var.
 */
export function dosyalariBirlestir(stokFiyat: Uint8Array, urunListesi: Uint8Array, olculer: Olcu[]): Satir[] {
  const stok = barkodaGore(kayitlar(stokFiyat, "Stok & Fiyat dosyası", ["Barkod", "Model Kodu", FIYAT, STOK]), "Stok & Fiyat dosyası");
  const urun = barkodaGore(kayitlar(urunListesi, "Ürün listesi dosyası", ["Barkod", "Model Kodu", "Boyut/Ebat", "Görsel 1"]), "Ürün listesi dosyası");

  // Trendyol arşivlenen ürünü listede gösterir ama Stok & Fiyat dosyasına koymaz.
  for (const [b, u] of urun) if (!stok.has(b) && metin(u, "Durum") === "Ürün arşivlendi") urun.delete(b);

  const eksik = [...stok.keys()].filter((b) => !urun.has(b)).concat([...urun.keys()].filter((b) => !stok.has(b)));
  if (eksik.length) {
    throw new DosyaHatasi(`İki dosya birbirini tutmuyor; ${eksik.length} barkod yalnızca birinde var (ör. ${eksik.slice(0, 3).join(", ")}). İkisini aynı anda indirip tekrar deneyin.`);
  }

  const satirlar = [...stok].map(([barkod, s]) => {
    const u = urun.get(barkod)!;
    const model = metin(s, "Model Kodu");
    const baslik = metin(u, "Ürün Adı");
    if (!model || !baslik) throw new DosyaHatasi(`${barkod}: model kodu veya ürün adı boş.`);
    const boyut = metin(u, "Boyut/Ebat");
    const olcu = boyut?.match(/^(\d+)\s*x\s*(\d+)$/i);
    // Ölçüler yatay tutulur (yükseklik × en); Yıldızlı Gece dosyada ters yazılmış.
    const kenarlar = olcu ? [Number(olcu[1]), Number(olcu[2])].sort((a, b) => a - b) : null;
    return {
      barkod,
      model_kodu: model,
      stok_kodu: metin(s, "Stok Kodu"),
      baslik,
      aciklama: metin(u, "Ürün Açıklaması"),
      marka: metin(s, "Marka"),
      kategori: metin(s, "Kategori İsmi"),
      renk: metin(u, "Ürün Rengi"),
      boyut,
      yukseklik: kenarlar?.[0] ?? null,
      en: kenarlar?.[1] ?? null,
      kanvas: false,
      fiyat: sayi(s, FIYAT, barkod),
      stok: Math.round(sayi(s, STOK, barkod)),
      komisyon: s["Komisyon Oranı"] === undefined ? null : sayi(s, "Komisyon Oranı", barkod),
      link: metin(u, "Trendyol.com Linki"),
      gorseller: Array.from({ length: 8 }, (_, i) => metin(u, `Görsel ${i + 1}`)).filter((g) => g !== null),
      kaynak: { stok_fiyat: s, urun_listesi: u },
    };
  });

  const kanvasDegil = new Set(
    satirlar
      .filter((s) => !/kanvas tablo/i.test(s.baslik) || !olculer.some((o) => o.yukseklik === s.yukseklik && o.en === s.en))
      .map((s) => s.model_kodu),
  );
  return satirlar.map((s) => ({ ...s, kanvas: !kanvasDegil.has(s.model_kodu) }));
}
