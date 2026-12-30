import assert from "node:assert/strict";
import { test } from "node:test";
import { kanepeyiBul } from "./kanepe.ts";
import { KANEPE_CM, rehberHucresi } from "./yerlesim.ts";

const resim = (width: number, height: number, renk: (x: number, y: number) => number[]) => {
  const data = new Uint8ClampedArray(width * height * 4);
  for (let y = 0; y < height; y++) for (let x = 0; x < width; x++) data.set([...renk(x, y), 255], (y * width + x) * 4);
  return { data, width, height };
};
const oda = (sol: number, sag: number, ust: number) =>
  resim(900, 600, (x, y) => {
    if (x >= sol && x < sag && y >= ust && y < 570) return [47 + (y % 9), 79 + (y % 9), 58];
    if (y >= 530) return [180, 140, 100];
    const isik = 240 - x / 45;
    return [isik, isik - 4, isik - 10];
  });

test("kanepe eni ve üstü bulunur", () => {
  assert.deepEqual(kanepeyiBul(oda(200, 700, 390)), { sol: 200, sag: 700, ust: 390 });
});

test("kanepe yoksa veya kadraja uymuyorsa reddedilir", () => {
  assert.equal(kanepeyiBul(oda(0, 0, 0)), null);
  assert.equal(kanepeyiBul(oda(20, 880, 390)), null);
  assert.equal(kanepeyiBul(oda(330, 860, 390)), null);
});

test("rehberde bütün ölçüler kanepeyle aynı ölçekte ve hücrenin içindedir", () => {
  const hucre = { x: 100, y: 200, en: 488, boy: 325 };
  for (const kanepe of [{ sol: 200, sag: 700, ust: 390 }, { sol: 130, sag: 770, ust: 330 }]) {
    for (const [enYuksek, liste] of [[133, [[30, 45], [133, 200]]], [150, [[30, 40], [150, 200]]], [100, [[20, 40], [100, 200]]]] as const) {
      for (const [yukseklik, en] of liste) {
        const { tablo, oda: o } = rehberHucresi({ width: 900, height: 600 }, kanepe, hucre, { yukseklik, en }, enYuksek);
        const kanepeEn = ((kanepe.sag - kanepe.sol) * hucre.en) / 900;
        assert.ok(Math.abs(tablo.en / kanepeEn - en / KANEPE_CM) < 1e-9);
        assert.ok(Math.abs(tablo.en / tablo.boy - en / yukseklik) < 1e-9);
        assert.ok(tablo.x >= hucre.x && tablo.y > hucre.y && tablo.x + tablo.en <= hucre.x + hucre.en, "hücreden taşıyor");
        assert.ok(tablo.y + tablo.boy < o.y + (kanepe.ust * hucre.en) / 900, "kanepeye değiyor");
      }
    }
  }
});
