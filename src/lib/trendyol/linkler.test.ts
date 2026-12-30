import assert from "node:assert/strict";
import { test } from "node:test";
import { linkleriEslestir } from "./linkler.ts";

const link = (ad: string, klasor = "a") => `https://cdn.dsmcdn.com/spm/117882/${klasor}/${ad}`;
const takim = (kok: string) => [1, 2, 3, 4, 5, 6, 7, 8].map((n) => link(`${kok}_${n}.jpeg`));

test("karışık sıradaki linkler tasarıma ve sıraya yerleşir, sistemde olmayan ayrılır", () => {
  const metin = [...takim("yeni-tablo"), ...takim("tugrasuleymansah")].reverse().join("\n") + "\n" + link("yeni-tablo_1.jpeg");
  const { tam, sorunlar } = linkleriEslestir(metin, ["TugraSüleymanSah", "StaryNight"]);
  assert.deepEqual(sorunlar, []);
  assert.deepEqual(tam.find((t) => t.modelKodu === "TugraSüleymanSah")?.gorseller, takim("tugrasuleymansah"));
  assert.deepEqual(tam.find((t) => t.kok === "yeni-tablo"), { kok: "yeni-tablo", modelKodu: null, gorseller: takim("yeni-tablo") });
});

test("eksik, çelişkili, belirsiz ve yabancı linkler kaydedilmez", () => {
  const eslestir = (linkler: string[], modeller: string[] = []) => linkleriEslestir(linkler.join(" "), modeller);
  for (const [sonuc, beklenen] of [
    [eslestir(takim("a").slice(1)), /a: 1\. görsel eksik/],
    [eslestir([...takim("a"), link("a_3.jpeg", "b")]), /3\. görsel için birden çok/],
    [eslestir(takim("a-1"), ["A 1", "a/1"]), /birden çok tasarıma/],
    [eslestir(["https://ornek.com/a_1.jpg"]), /Trendyol görsel linki değil/],
    [eslestir([link("tugra1.jpeg")]), /Dosya adı tanınmadı: tugra1\.jpeg/],
  ] as const) {
    assert.equal(sonuc.tam.length, 0);
    assert.match(sonuc.sorunlar.join("\n"), beklenen);
  }
});

test("arada boşluk olmadan art arda yapıştırılan linkler ayrılır", () => {
  assert.deepEqual(linkleriEslestir(takim("a").join(""), []).tam[0]?.gorseller, takim("a"));
});
