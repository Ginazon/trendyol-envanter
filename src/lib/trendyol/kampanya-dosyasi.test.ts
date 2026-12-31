import assert from "node:assert/strict";
import { test } from "node:test";
import * as XLSX from "xlsx";
import { kampanyaOku, kampanyaYaz } from "./kampanya-dosyasi.ts";

const M = "İndirim Uygulanmadan Önceki Maksimum Fiyat";
const F = "İndirim Uygulanmadan Önceki Fiyat";
const yap = (t: unknown[][]) => new Uint8Array(XLSX.write(XLSX.utils.book_new(XLSX.utils.aoa_to_sheet(t), "KampanyaUrunleri"), { type: "array", bookType: "xlsx" }));
const tablo = [
  ["", "", "500 TL Üzerine 50 TL İndirim!  - 11", null, "Plus Ek 8% İndirim - 25% Trendyol Karşılamalı - 22", null, ""],
  ["Barkod", "Mevcut Satış Fiyatı", M, F, M, F, "ListingId"],
  ["A-1", 1000, "1000.0", "", "990.5", "Uygun değil", "x"],
  ["B-1", 500, "480.25", "", "500.0", "", "y"],
];
const dosya = yap(tablo);

test("kampanyalar, en yüksek fiyat ve uygunluk okunur", () => {
  const d = kampanyaOku(dosya);
  assert.deepEqual(d.kampanyalar, [{ id: "11", ad: "500 TL Üzerine 50 TL İndirim!" }, { id: "22", ad: "Plus Ek 8% İndirim - 25% Trendyol Karşılamalı" }]);
  assert.deepEqual(d.satirlar[0], { barkod: "A-1", fiyat: 1000, teklifler: [{ enCok: 1000, uygun: true }, { enCok: 990.5, uygun: false }] });
  assert.throws(() => kampanyaOku(yap([["Barkod"], ["A"]])), /katılım dosyası değil/);
});

test("yalnızca seçilen hücreler dolar", () => {
  const s = kampanyaYaz(dosya, new Map([["11", new Map([["A-1", 999.9], ["B-1", 480.25]])], ["22", new Map([["B-1", 450]])]]));
  assert.equal(s.satirSayisi, 2);
  const yeni = XLSX.utils.sheet_to_json<unknown[]>(XLSX.read(s.dosya, { type: "array" }).Sheets.KampanyaUrunleri, { header: 1, defval: null });
  const beklenen = tablo.map((r) => r.map((h) => h || null));
  beklenen[2][3] = 999.9;
  beklenen[3][3] = 480.25;
  beklenen[3][5] = 450;
  assert.deepEqual(yeni.map((r) => r.map((h) => h || null)), beklenen);
});

test("uygun olmayan ürün ve yüksek fiyat reddedilir", () => {
  const dene = (id: string, barkod: string, fiyat: number) => () => kampanyaYaz(dosya, new Map([[id, new Map([[barkod, fiyat]])]]));
  assert.throws(dene("22", "A-1", 900), /giremiyor/);
  assert.throws(dene("11", "B-1", 480.26), /en çok 480.25/);
  assert.throws(dene("33", "B-1", 400), /dosyada yok/);
});
