import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import * as XLSX from "xlsx";
import { desi } from "../desi.ts";
import { barkodYap, bilinmeyenAlanlar, boyutYaz, metinAlanlari, modelKoduYap, type Ortam, sablonOku, sabitSorunlari, tasarimSatirlari, varsayilanMetinler, type YeniTasarim, yuklemeDosyasi } from "./yukleme.ts";

const sablon = sablonOku(new Uint8Array(readFileSync(new URL("./sablon/kanvas-yukleme.xlsx", import.meta.url))));
const sabit = { marka: "Marka", kat: "842", stok: "100", sevk: "1", kdv: "20", otv: "0", mensei: "TR", mat: "Kanvas", cerceve: "Çerçevesiz", uretici: "Üretici", mail: "a@ornek.com", adres: "Adres", talimat: "Kuru bezle siliniz." };
const ortam: Ortam = { sablon, sabit, metinler: varsayilanMetinler, paketKalinligi: 5 };
const olcu = { yukseklik: 30, en: 45, fiyat: 100.9 };
const tasarim: YeniTasarim = {
  model_kodu: "DENEME-1", ad: "Kuş & <Dal>", tema: "Doğa", renk: "Bej", baslik: null, aciklama: null,
  gorseller: [1, 2, 3, 4, 5, 6, 7, 8].map((n) => `https://cdn.dsmcdn.com/deneme-1_${n}.jpg`),
  varyantlar: [
    { barkod: "DENEME-1-030X045", istisna_fiyat: null, olcu },
    { barkod: "DENEME-1-080X120", istisna_fiyat: 250, olcu: { yukseklik: 80, en: 120, fiyat: 200 } },
  ],
};

test("model kodu, barkod ve desi", () => {
  assert.equal(modelKoduYap("TugraSüleymanSah"), "TUGRASULEYMANSAH");
  assert.equal(modelKoduYap(" çınar ışığı 2 "), "CINAR-ISIGI-2");
  assert.equal(barkodYap("TUGRASULEYMANSAH", { yukseklik: 80, en: 120 }), "TUGRASULEYMANSAH-080X120");
  assert.deepEqual([desi(30, 45, 5), desi(40, 60, 5), desi(133, 200, 5)], [3, 5, 46]);
});

test("boyut Trendyol listesindeki yazımla çıkar", () => {
  const liste = sablon.secenekler["Boyut/Ebat"];
  assert.equal(boyutYaz({ yukseklik: 80, en: 120 }, liste), "80 x 120");
  assert.equal(boyutYaz({ yukseklik: 80, en: 107 }, liste), "107 x 80");
  assert.equal(boyutYaz({ yukseklik: 100, en: 133 }, liste), null);
});

test("dosya şablonun bütün sütunlarıyla geri okunur", () => {
  const { satirlar, sorunlar } = tasarimSatirlari(tasarim, ortam);
  assert.deepEqual([sorunlar, sabitSorunlari(ortam)], [[], []]);
  const kitap = XLSX.read(yuklemeDosyasi(sablon, satirlar), { type: "array" });
  assert.equal(kitap.SheetNames.length, 5);
  const [basliklar, a, b, ...fazla] = XLSX.utils.sheet_to_json<(string | number | null)[]>(kitap.Sheets[kitap.SheetNames[0]], { header: 1, defval: null });
  assert.equal(basliklar.length, 50);
  assert.equal(fazla.length, 0);
  const al = (s: typeof a, ad: string) => s[basliklar.indexOf(ad)];
  assert.equal(al(a, "Ürün Adı"), "Marka Kuş & <Dal> Kanvas Tablo Modern Salon ve Yatak Odası Duvar Dekoru");
  assert.match(String(al(a, "Ürün Açıklaması")), /^Kuş & <Dal> kanvas tablo\./);
  const eski = tasarimSatirlari({ ...tasarim, aciklama: "{olcu} cm {ad} tablo" }, ortam).satirlar[0];
  assert.match(String(eski["Ürün Açıklaması"]), /^Kuş .* tablo$/);
  assert.deepEqual([al(a, "Trendyol'da Satılacak Fiyat (KDV Dahil)"), al(b, "Trendyol'da Satılacak Fiyat (KDV Dahil)")], [100.9, 250]);
  assert.deepEqual([al(b, "Boyut/Ebat"), al(b, "Desi"), al(b, "Görsel 8")], ["80 x 120", 17, "https://cdn.dsmcdn.com/deneme-1_8.jpg"]);
  assert.deepEqual([a[11], a[38]], ["TR", "TR"]);
});

test("tek görsel linki değişince Excel'de yalnızca o sütun değişir, boş link bildirilir", () => {
  const satir = (gorseller: string[]) => tasarimSatirlari({ ...tasarim, gorseller }, ortam);
  const [eski, yeni] = [satir(tasarim.gorseller).satirlar[0], satir(tasarim.gorseller.with(2, "https://cdn.dsmcdn.com/gercek.jpg")).satirlar[0]];
  assert.deepEqual(Object.keys(yeni).filter((k) => yeni[k] !== eski[k]), ["Görsel 3"]);
  assert.deepEqual(satir(tasarim.gorseller.with(2, "")).sorunlar, ["Görsel linki yok: 3"]);
});

test("eksik tasarım ve hatalı sabit bilgi bildirilir", () => {
  const { sorunlar } = tasarimSatirlari({ ...tasarim, ad: "Çok ".repeat(20), tema: "Yok", gorseller: [], varyantlar: [{ barkod: "X", istisna_fiyat: null, olcu: { ...olcu, fiyat: null } }] }, ortam);
  assert.match(sorunlar.join("|"), /^Başlık \d+ karakter.*Tema.*Görsel linkleri yok.*30×45: fiyat girilmemiş$/);
  assert.deepEqual(sabitSorunlari({ ...ortam, sabit: { ...sabit, kat: "", mat: "Bez" } }), ["Kategori tam sayı olmalı", "Materyal Trendyol listesinde yok"]);
  assert.deepEqual(bilinmeyenAlanlar("{ad} {olcu} {xyz}", metinAlanlari.baslik), ["{olcu}", "{xyz}"]);
});
