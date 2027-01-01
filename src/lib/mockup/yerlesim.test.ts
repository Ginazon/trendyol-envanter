import assert from "node:assert/strict";
import { test } from "node:test";
import { aydinlikTablosu, dosyaKoku, EN_UZUN_MODEL, enYakinSeri, kareyeYakin, kesilenYuzde, kirp, modelOner, yonlu } from "./yerlesim.ts";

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
  assert.deepEqual([1.5, 1.9, 1.33, 1.42, 2.6, 0.7].map((o) => enYakinSeri(o, seriler)), [0, 1, 2, 0, 1, 0]);
  assert.deepEqual([2 / 3, 0.5, 0.75].map((o) => enYakinSeri(o, seriler)), [0, 1, 2]);
  assert.deepEqual([true, false, null].map((d) => yonlu({ yukseklik: 80, en: 120 }, d).en), [80, 120, 120]);
});

test("seçilen seri resimden en az kesen seridir", () => {
  const seriler = [[30, 45], [20, 40], [30, 40]].map(([yukseklik, en]) => ({ olculer: [{ yukseklik, en }] }));
  for (const [w, h] of [[640, 960], [1000, 1000], [700, 1500], [800, 610], [1600, 900], [400, 560]]) {
    const kesilen = seriler.map(({ olculer: [o] }) => {
      const y = yonlu(o, h > w);
      return kesilenYuzde(w, h, y.en / y.yukseklik);
    });
    assert.equal(kesilen[enYakinSeri(w / h, seriler)], Math.min(...kesilen));
  }
  assert.deepEqual([kesilenYuzde(640, 960, 2 / 3), kesilenYuzde(1000, 1000, 2), kesilenYuzde(300, 200, 1.5, { x: 0, y: 0, yakinlik: 2 })], [0, 50, 75]);
  assert.deepEqual([kareyeYakin(1000, 1030), kareyeYakin(900, 1000)], [true, false]);
});

test("aydınlatma orta tonları açar, siyahı ve beyazı korur", () => {
  assert.ok(aydinlikTablosu(0).every((v, i) => v === i));
  const t = aydinlikTablosu(30);
  assert.deepEqual([t[0], t[255]], [0, 255]);
  assert.ok(t[64] > 80 && t[64] < 95);
  assert.ok(t.every((v, i) => v >= i && (i === 0 || v >= t[i - 1])));
  assert.ok(aydinlikTablosu(60)[64] > t[64]);
});

test("dosya adında Türkçe harf ve boşluk kalmaz", () => {
  assert.equal(dosyaKoku("TugraSüleymanSah"), "tugrasuleymansah");
  assert.equal(dosyaKoku(" WR KNV/001 İĞÜŞÖÇ "), "wr-knv-001-igusoc");
});

test("uzun dosya adından Trendyol'un 40 karakter sınırına sığan kod önerilir", () => {
  assert.equal(modelOner("StaryNight.jpg"), "StaryNight");
  assert.equal(modelOner("Vincent van Gogh - The Starry Night - Google Art Project.jpg"), "vincent-van-gogh-the-starry");
  assert.equal(modelOner("a".repeat(60) + ".png"), "a".repeat(30));
  assert.ok(`${"a".repeat(EN_UZUN_MODEL)}_8.jpg`.length <= 40);
});
