import assert from "node:assert/strict";
import { test } from "node:test";
import { dosyaKoku, enYakinSeri, kirp } from "./yerlesim.ts";

const yakin = (a: number, b: number) => assert.ok(Math.abs(a - b) < 0.01, `${a} ≠ ${b}`);

test("kırpma oranı korur ve kaynağın dışına taşmaz", () => {
  for (const [w, h] of [[3000, 2000], [1000, 4000], [4000, 1000]]) {
    for (const konum of [0, 0.5, 1]) {
      const d = kirp(w, h, 1.5, { x: konum, y: konum, yakinlik: 1.7 });
      yakin(d.en / d.boy, 1.5);
      assert.ok(d.x >= 0 && d.y >= 0 && d.x + d.en <= w + 0.01 && d.y + d.boy <= h + 0.01);
    }
  }
  assert.deepEqual(kirp(3000, 2000, 1.5), { x: 0, y: 0, en: 3000, boy: 2000 });
});

test("seri resmin oranından bulunur", () => {
  const seriler = [[30, 45], [20, 40], [30, 40]].map(([yukseklik, en]) => ({ olculer: [{ yukseklik, en }] }));
  assert.deepEqual([1.5, 1.9, 1.33, 1.42, 2.6, 0.7].map((o) => enYakinSeri(o, seriler)), [0, 1, 2, 0, 1, 2]);
});

test("dosya adında Türkçe harf ve boşluk kalmaz", () => {
  assert.equal(dosyaKoku("TugraSüleymanSah"), "tugrasuleymansah");
  assert.equal(dosyaKoku(" WR KNV/001 İĞÜŞÖÇ "), "wr-knv-001-igusoc");
});
