import assert from "node:assert/strict";
import { test } from "node:test";
import { type Parca, tarifeOku, tarifeSorunu } from "./kargo-tarifesi.ts";

const X = { desi: 50, Aras: 100, PTT: 250, TEX: 350 };
const satir = (y: number, desi: string, aras: string, ptt: string, tex: string): Parca[] => [[desi, X.desi], [aras, X.Aras], [ptt, X.PTT], [tex, X.TEX]].flatMap(([metin, x]) => (metin ? [{ metin: String(metin), x: Number(x), y }] : []));
const sayfa = (ilk: number, son: number, texSon = 999) => [
  ...satir(700, "Desi/KG", "Aras", "PTT", "TEX"),
  ...Array.from({ length: son - ilk + 1 }, (_, i) => satir(690 - i * 7, String(ilk + i), (100 + ilk + i).toFixed(2), "1.00", ilk + i <= texSon ? (90 + ilk + i).toFixed(2) : "")).flat(),
];
const baslik = (metin: string): Parca => ({ metin, x: 50, y: 760 });

test("yalnızca TEX ve Aras okunur, sayfalar birleşir, biten sütun kabul edilir", () => {
  const { gecerlilik, satirlar } = tarifeOku([[baslik("5 Ekim 2026 İTİBARIYLA GEÇERLİ"), ...sayfa(0, 50)], sayfa(51, 120, 70), [baslik("Tekrar Sevk"), { metin: "4250", x: 100, y: 100 }]]);
  assert.equal(gecerlilik, "2026-10-05");
  assert.deepEqual([satirlar.length, satirlar.filter((s) => s.firma === "TEX").length], [192, 71]);
  assert.deepEqual(satirlar.filter((s) => s.desi === 51), [{ firma: "Aras", desi: 51, ucret: 151 }, { firma: "TEX", desi: 51, ucret: 141 }]);
});

test("Türkçe harfi kaybolmuş ay tanınır, tarih yoksa boş kalır", () => {
  const tarih = (m: string) => tarifeOku([[baslik(m), ...sayfa(0, 80)]]).gecerlilik;
  assert.deepEqual(["12 ubat 2027 T", "1 Austos 2027", "3 Kasm 2027", "15 Ocak 2027", "Kargo fiyatları"].map(tarih), ["2027-02-12", "2027-08-01", "2027-11-03", "2027-01-15", null]);
});

test("başka PDF, eksik desi ve düşen fiyat kaydedilmez", () => {
  assert.throws(() => tarifeOku([[baslik("Fatura")]]), /okunamadı/);
  assert.throws(() => tarifeOku([sayfa(0, 80).filter((p) => !(p.x === X.TEX && p.metin === "100.00"))]), /TEX sütununda 10 desi eksik/);
  const { satirlar } = tarifeOku([sayfa(0, 80)]);
  assert.match(tarifeSorunu(satirlar.map((s) => (s.desi === 40 ? { ...s, ucret: 1 } : s)))!, /40 desi fiyatı beklenmedik/);
});
