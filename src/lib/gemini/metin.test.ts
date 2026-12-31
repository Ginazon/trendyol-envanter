import assert from "node:assert/strict";
import { test } from "node:test";
import { oneriIstemi, oneriOku, oneriUyarilari } from "./metin.ts";

test("yanıt düz metne indirilir, eksikse reddedilir", () => {
  assert.deepEqual(oneriOku({ baslik: ' <b>"Gece"</b>  Kanvas ', aciklama: "Bir\n{ad} tablo." }), { baslik: "Gece Kanvas", aciklama: "Bir ad tablo." });
  for (const x of [null, [], { baslik: "A" }, { baslik: "", aciklama: "b" }]) assert.equal(oneriOku(x), null);
});

test("uzun başlık, ölçü ve bilgide olmayan iddia uyarılır", () => {
  assert.deepEqual(oneriUyarilari({ baslik: "Gece Kanvas Tablo", aciklama: "Mavi tonlarda, 3 cm kasalı." }, ""), []);
  assert.equal(oneriUyarilari({ baslik: "x".repeat(101), aciklama: "80 x 120 cm, Orijinal ve UV dayanımlı." }, "").length, 3);
  assert.deepEqual(oneriUyarilari({ baslik: "A", aciklama: "Solmaz baskı." }, "Renkleri solmaz."), []);
  assert.deepEqual(oneriUyarilari({ baslik: "A", aciklama: "Kuvvetli renkler." }, ""), []);
});

test("istemde ad ve ürün bilgisi geçer, boş tema yazılmaz", () => {
  const i = oneriIstemi({ ad: "Yıldızlı Gece", tema: "", ornekBaslik: "Örnek", urunBilgisi: "3 cm kasa." });
  assert.ok(i.includes("Tablo adı: Yıldızlı Gece\nÖrnek başlık: Örnek\nÜrün bilgisi: 3 cm kasa."));
});
