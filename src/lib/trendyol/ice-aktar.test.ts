import assert from "node:assert/strict";
import { test } from "node:test";
import * as XLSX from "xlsx";
import { DosyaHatasi, dosyalariBirlestir as birlestir } from "./ice-aktar.ts";

const olculer = [{ yukseklik: 40, en: 60 }, { yukseklik: 30, en: 45 }];
const dosyalariBirlestir = (a: Uint8Array, b: Uint8Array) => birlestir(a, b, olculer);

const dosya = (satirlar: unknown[][]) => {
  const kitap = XLSX.utils.book_new();
  XLSX.utils.book_append_sheet(kitap, XLSX.utils.aoa_to_sheet(satirlar), "Sayfa");
  return new Uint8Array(XLSX.write(kitap, { type: "array", bookType: "xlsx" }));
};
const stok = (...satirlar: unknown[][]) =>
  dosya([["Ürün Bilgileri"], ["Zorunlu"], ["Barkod", "Stok Kodu", "Komisyon Oranı", "Model Kodu", "Marka", "Kategori İsmi", "Trendyol Satış Fiyatı (TSF) (KDV Dahil)", "Ürün Stok Adedi"], ...satirlar]);
const urun = (...satirlar: unknown[][]) =>
  dosya([["Barkod", "Model Kodu", "Boyut/Ebat", "Ürün Adı", "Görsel 1", "Görsel 2"], ...satirlar]);

test("iki dosya barkoda göre birleşir, ters yazılan ölçü düzelir", () => {
  const [a, b] = dosyalariBirlestir(
    stok(["ŞB60x40", "S1", 21, "ŞB", "marka", "Tablo", 1239.9, 50], ["M1", null, 21, "M", "marka", "Poster", 100, 0]),
    urun(["M1", "M", null, "Ahşap Pano", "https://a/1.jpg", null], ["ŞB60x40", "ŞB", "60 x 40", "Yıldız Kanvas Tablo", "https://a/2.jpg", "https://a/3.jpg"]),
  );
  assert.deepEqual([a.barkod, a.kanvas, a.yukseklik, a.en, a.boyut, a.fiyat, a.stok], ["ŞB60x40", true, 40, 60, "60 x 40", 1239.9, 50]);
  assert.deepEqual(a.gorseller, ["https://a/2.jpg", "https://a/3.jpg"]);
  assert.deepEqual([b.kanvas, b.yukseklik, b.stok_kodu, b.stok], [false, null, null, 0]);
});

test("adında kanvas geçse de boyutu sistemde olmayan model kanvas sayılmaz", () => {
  const s = (b: string) => [b, b, 21, "ESKI", "m", "Tablo", 10, 1];
  const u = (b: string, boyut: string) => [b, "ESKI", boyut, "3lü Kanvas Tablo", "https://a", null];
  const sonuc = dosyalariBirlestir(stok(s("E1"), s("E2")), urun(u("E1", "30 x 45"), u("E2", "23 x 32")));
  assert.deepEqual(sonuc.map((x) => x.kanvas), [false, false]);
});

test("yalnızca ürün listesinde olan arşivlenmiş ürün atlanır", () => {
  const liste = dosya([
    ["Barkod", "Model Kodu", "Boyut/Ebat", "Ürün Adı", "Görsel 1", "Durum"],
    ["B1", "M", "30 x 45", "Ad", "https://a", null],
    ["ESKI", "E", null, "Eski", "https://a", "Ürün arşivlendi"],
  ]);
  assert.deepEqual(dosyalariBirlestir(stok(["B1", "S", 21, "M", "m", "k", 10, 1]), liste).map((s) => s.barkod), ["B1"]);
});

test("hatalı dosyalar reddedilir", () => {
  const s = ["B1", "S", 21, "M", "m", "k", 10, 1];
  const u = ["B1", "M", "30 x 45", "Ad", "https://a", null];
  assert.throws(() => dosyalariBirlestir(urun(u), urun(u)), DosyaHatasi);
  assert.throws(() => dosyalariBirlestir(stok(s), urun(["B2", ...u.slice(1)])), /yalnızca birinde/);
  assert.throws(() => dosyalariBirlestir(stok(s, s), urun(u)), /iki kez/);
  assert.throws(() => dosyalariBirlestir(stok(["B1", "S", 21, "M", "m", "k", "abc", 1]), urun(u)), /sayı değil/);
});
