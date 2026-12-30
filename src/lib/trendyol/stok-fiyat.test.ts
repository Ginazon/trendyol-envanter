import assert from "node:assert/strict";
import { test } from "node:test";
import * as XLSX from "xlsx";
import { FIYAT, STOK } from "./ice-aktar.ts";
import { degisimBul, silmeDosyasi, stokFiyatOku, stokFiyatYaz } from "./stok-fiyat.ts";

const basliklar = ["Barkod", "Ürün Adı", "Model Kodu", FIYAT, STOK, "Buybox Sırası"];
const yap = (satirlar: unknown[][]) =>
  new Uint8Array(XLSX.write(XLSX.utils.book_new(XLSX.utils.aoa_to_sheet([["Bilgi"], ["Zorunlu"], basliklar, ...satirlar]), "Stok & Fiyat"), { type: "array", bookType: "xlsx" }));
const dosya = yap([["A-1", "Tablo", "A", 100, 5, 1], ["A-2", "Tablo", "A", 200.9, 6, null], ["B-1", "Diğer", "B", 300, 7, 2]]);

test("yalnızca değişen satırlar ve yalnızca fiyat ile stok hücreleri yazılır", () => {
  const sonuc = stokFiyatYaz(dosya, new Map([["A-1", { fiyat: 100 }], ["A-2", { fiyat: 250.9 }], ["B-1", { stok: 0 }], ["YOK", { stok: 1 }]]));
  assert.equal(sonuc.satirSayisi, 2);
  const s = XLSX.read(sonuc.dosya, { type: "array" }).Sheets["Stok & Fiyat"];
  assert.deepEqual(XLSX.utils.sheet_to_json(s, { header: 1, defval: null }).slice(2), [basliklar, ["A-2", "Tablo", "A", 250.9, 6, null], ["B-1", "Diğer", "B", 300, 0, 2]]);
  assert.equal(s["!ref"], "A1:F5");
});

test("işlemler, silme dosyası ve hatalı dosya", () => {
  assert.deepEqual([degisimBul("kapat", 5, 100), degisimBul("ac", 5, 100), degisimBul("fiyat", 5, 100), degisimBul("fiyat", null, 100), degisimBul("sil", 5, 100)], [{ stok: 0 }, { stok: 100 }, { fiyat: 5 }, {}, {}]);
  const s = XLSX.read(silmeDosyasi(["A-1", "B-1"]), { type: "array" }).Sheets.Sheet1;
  assert.deepEqual(XLSX.utils.sheet_to_json(s, { header: 1 }), [["Barkod"], ["A-1"], ["B-1"]]);
  assert.throws(() => stokFiyatOku(silmeDosyasi(["A"])), /Stok & Fiyat dosyası değil/);
  assert.throws(() => stokFiyatOku(yap([["A", "", "", 1, 1], ["A", "", "", 1, 1]])), /iki kez/);
  assert.throws(() => stokFiyatOku(yap([["A", "", "", "x", 1]])), /sayı değil/);
});
