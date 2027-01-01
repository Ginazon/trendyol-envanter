import assert from "node:assert/strict";
import { test } from "node:test";
import { gerekenFiyat, karHesapla, satisFiyati, varsayilanAyar, vitrinFiyati } from "./fiyat.ts";

const ayar = { ...varsayilanAyar, hizmet: 12, komisyon: 20 };
const gider = { maliyet: 400, kargo: 100, komisyon: 20 };

test("net kâr elle yapılan hesapla kuruşu kuruşuna aynı", () => {
  // 1200 → 1000 net; komisyon 240/1,2 = 200; kargo 100; hizmet 12/1,2 = 10; maliyet 400 → 290
  const h = karHesapla(1200, gider, ayar);
  assert.deepEqual([h.netSatis, h.komisyonGideri, h.hizmet, h.kar, h.maliyetOrani, h.satisOrani], [1000, 200, 10, 290, 72.5, 29]);
  // 1200 − 240 − 120 − 12 − 10 stopaj = 818
  assert.deepEqual([h.stopaj, h.hesabaGecen, h.komisyonKdvli], [10, 818, 240]);
  // Kuruşlu örnek: 1239,90 → 1033,25; %21 → 216,98; 13,19 → 10,99
  const k = karHesapla(1239.9, { maliyet: 350, kargo: 114.1, komisyon: 21 }, varsayilanAyar);
  assert.deepEqual([k.netSatis, k.komisyonGideri, k.hizmet, k.kar], [1033.25, 216.98, 10.99, 341.18]);
});

test("iade payı gidiş ve dönüş kargosudur, stopaj kârı değiştirmez", () => {
  assert.equal(karHesapla(1200, gider, { ...ayar, iade: 5 }).kar, 280);
  assert.equal(karHesapla(1200, gider, { ...ayar, stopaj: 0 }).kar, 290);
});

test("gereken fiyat hedefi tutturan en düşük kuruştur", () => {
  for (const maliyet of [218, 390.55, 2215]) for (const kargo of [81.95, 645.01]) for (const komisyon of [0, 8.5, 21]) for (const oran of [0, 30, 45, 72.5]) {
    const g = { maliyet, kargo, komisyon };
    const p = gerekenFiyat(oran, g, varsayilanAyar)!;
    const hedef = Math.round(maliyet * oran) / 100;
    assert.ok(karHesapla(p, g, varsayilanAyar).kar >= hedef);
    assert.ok(karHesapla(Math.round(p * 100 - 1) / 100, g, varsayilanAyar).kar < hedef);
  }
  assert.equal(gerekenFiyat(0, { ...gider, komisyon: 100 }, ayar), null);
});

test("vitrin fiyatı yukarı yuvarlar, istisna fiyat önce gelir", () => {
  assert.deepEqual([1230.01, 1239.9, 1239.91, 1240, 3].map(vitrinFiyati), [1239.9, 1239.9, 1249.9, 1249.9, 9.9]);
  assert.equal(satisFiyati({ istisna_fiyat: null, olcu: { fiyat: 5 } }), 5);
  assert.equal(satisFiyati({ istisna_fiyat: 7, olcu: { fiyat: 5 } }), 7);
});

test("reklam payı kârdan düşer, gereken fiyatı yükseltir (K-62)", () => {
  assert.equal(karHesapla(1200, gider, { ...ayar, reklam: 15 }).kar, 275);
  const p = gerekenFiyat(45, gider, { ...ayar, reklam: 15 })!;
  assert.ok(p > gerekenFiyat(45, gider, ayar)! && karHesapla(p, gider, { ...ayar, reklam: 15 }).kar >= 180);
});
