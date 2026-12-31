import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { test } from "node:test";
import * as XLSX from "xlsx";
import { bilgiFarki, bilgiOku, farkUygula } from "./bilgi-farki.ts";
import { aciklamaDuzelt, bilgiSorunu, urunBilgiOku, urunBilgiYaz, urunDosyasiKur } from "./urun-bilgi.ts";

const g = (n: number) => `https://cdn.dsmcdn.com/${n}.jpg`;
const basliklar = ["Barkod", "Model Kodu", "Ürün Adı", "Ürün Açıklaması", "Desi", ...[1, 2, 3, 4, 5, 6, 7, 8].map((n) => `Görsel ${n}`), "Durum"];
const satir = (barkod: string, model: string, desi: string) => [barkod, model, `${model} başlık`, "&quot;Ad&quot; tablo.; İkinci cümle.;", desi, ...[1, 2, 3, 4, 5, 6, 7].map(g), "", "x"];
const yap = (t: unknown[][]) => new Uint8Array(XLSX.write(XLSX.utils.book_new(XLSX.utils.aoa_to_sheet(t), "Ürünler"), { type: "array", bookType: "xlsx" }));
const dosya = yap([basliklar, satir("A-1", "A", "5.0"), satir("B-1", "B", "0.0"), satir("B-2", "B", "7.0")]);

test("yalnızca seçilen model kalır, yalnızca değişen hücreler yazılır", () => {
  const b = urunBilgiOku(dosya).find((m) => m.model === "B")!;
  assert.equal(b.aciklama, '"Ad" tablo. İkinci cümle.');
  const yeni = { ...b, baslik: "Yeni & <güzel> $& başlık", gorseller: b.gorseller.with(7, g(9)) };
  const sonuc = urunBilgiYaz(dosya, new Map([["B", yeni]]), new Map([["B-1", 3], ["B-2", 7], ["A-1", 99]]));
  assert.equal(sonuc.satirSayisi, 2);
  const [bas, b1, b2, ...fazla] = XLSX.utils.sheet_to_json<string[]>(XLSX.read(sonuc.dosya, { type: "array" }).Sheets["Ürünler"], { header: 1 });
  assert.deepEqual(bas, basliklar);
  assert.deepEqual(b1, ["B-1", "B", yeni.baslik, b.aciklama, "3.0", ...yeni.gorseller, "x"]);
  assert.deepEqual([b2[0], b2[4], fazla.length], ["B-2", "7.0", 0]);
});

test("hatalı bilgi ve dosya reddedilir", () => {
  const [a] = urunBilgiOku(dosya);
  assert.equal(bilgiSorunu(a, a), null);
  const uzun = { ...a, baslik: "x".repeat(120) };
  assert.equal(bilgiSorunu(uzun, uzun), null);
  assert.match(bilgiSorunu(a, { ...a, baslik: "x".repeat(101) })!, /başlık/);
  assert.match(bilgiSorunu(a, { ...a, gorseller: a.gorseller.with(2, "") })!, /görsel 3 boş/);
  assert.match(bilgiSorunu(a, { ...a, gorseller: a.gorseller.with(7, g(1)) })!, /1 ve 8/);
  assert.match(bilgiSorunu(a, { ...a, gorseller: a.gorseller.with(7, "bozuk") })!, /görsel 8/);
  assert.equal(aciklamaDuzelt("80 x 120; mat.; Asılır!;"), "80 x 120; mat. Asılır!");
  assert.throws(() => urunBilgiOku(yap([["Barkod"], ["A"]])), /ürün listesi/);
});

test("saklanan satırlardan Trendyol dosyası yeniden kurulur", () => {
  const sablon = new Uint8Array(readFileSync(new URL("./sablon/urun-bilgi.xlsx", import.meta.url)));
  const kayit = (barkod: string) => ({ "Partner ID": "1", Barkod: barkod, "Model Kodu": "A", "Ürün Adı": "Tablo & $& <1>", "Ürün Açıklaması": "&quot;Ad&quot; tablo.; Son.;", Desi: "5.0", "Görsel 1": g(1), Menşei: "TR" });
  const kurulan = urunDosyasiKur(sablon, [kayit("A-1"), kayit("A-2")]);
  const satirlar = XLSX.utils.sheet_to_json<Record<string, string>>(XLSX.read(kurulan, { type: "array" }).Sheets["Ürünler"], { defval: "" });
  assert.equal(satirlar.length, 2);
  assert.deepEqual(Object.fromEntries(Object.entries(satirlar[1]).filter(([, v]) => v)), kayit("A-2"));
  const [a] = urunBilgiOku(kurulan);
  assert.deepEqual([a.baslik, a.aciklama, a.satirlar.length], ["Tablo & $& <1>", '"Ad" tablo. Son.', 2]);
  assert.equal(urunBilgiYaz(kurulan, new Map([["A", { ...a, baslik: "Yeni" }]]), new Map()).satirSayisi, 2);
});

test("bekleyen değişiklik yalnızca değişen alanları taşır", () => {
  const [a] = urunBilgiOku(dosya);
  assert.equal(bilgiFarki(a, a), null);
  const fark = bilgiFarki(a, { ...a, baslik: "Yeni", gorseller: a.gorseller.with(2, g(9)) })!;
  assert.deepEqual(fark, { baslik: "Yeni", gorseller: { "2": g(9) } });
  // Arada Trendyol'daki başka alan değişirse o korunur.
  const taze = farkUygula({ ...a, aciklama: "Taze", gorseller: a.gorseller.with(0, g(5)) }, fark);
  assert.deepEqual([taze.baslik, taze.aciklama, taze.gorseller[0], taze.gorseller[2]], ["Yeni", "Taze", g(5), g(9)]);
  assert.deepEqual(farkUygula(a, undefined), a);
  assert.deepEqual(bilgiOku(a, { baslik: " A  b ", gorseller: [g(1), 5] }), { baslik: "A b", aciklama: "", gorseller: [g(1), "", "", "", "", "", "", ""] });
});
