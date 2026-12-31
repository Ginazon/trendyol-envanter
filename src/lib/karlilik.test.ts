import assert from "node:assert/strict";
import { test } from "node:test";
import { varsayilanAyar } from "./fiyat.ts";
import { donemHarcamasi, donemKari, eskiReklamMi, type Iade, iadeOzeti, type Reklam, type ReklamRaporu, reklamSonu, reklamSonucu, type Siparis, siparisDurumu } from "./karlilik.ts";

const ayar = { ...varsayilanAyar, hizmet: 12, iade: 5, reklam: 99 };
const s = (x: Partial<Siparis>): Siparis => ({ paket: "1", siparis_no: "S1", barkod: "A", tarih: "2027-01-05", durum: "Teslim Edildi", urun: "Eski", adet: 1, tutar: 1300, indirim: 100, komisyon: 20, kargo: 120, ...x });
const rapor: ReklamRaporu = { durum: "Tamamlandı", harcanan: 700, gunluk: null, tiklama: 1, goruntulenme: 1, satis: 20, ciro: 7000, icerikler: [] };
const r = (x: Partial<Reklam>): Reklam => ({ id: "1", tur: "urun", ad: "r", baslangic: "2027-01-01", bitis: "2027-01-07", butce: null, aciklama: "", rapor, rapor_zamani: "2027-02-01T10:00:00Z", ...x });

test("dönem kârı elle hesapla aynı; reklam adede eşit bölünür", () => {
  // A: 1200 → 1000 − 200 komisyon − 100 kargo − 10 hizmet − 400 maliyet = 290. B: 2 adet, 1000 − 200 − 100 − 10 = 690.
  const d = donemKari([s({}), s({ paket: "2", barkod: "B", adet: 2 })], [], 30, { A: { ad: "Tablo", tasarim: "Tablo", maliyet: 400 } }, ayar);
  assert.equal(d.reklamPayi, 10);
  assert.deepEqual([d.bilinen.adet, d.bilinen.maliyet, d.bilinen.kar, d.bilinen.oran], [1, 400, 280, 70]);
  assert.deepEqual([d.ciro, d.komisyon, d.kargo, d.hizmet, d.kalan], [2400, 400, 200, 20, 1350]);
  assert.deepEqual(d.urunler.map((u) => [u.ad, u.kar, u.kalan]), [["Tablo", 280, 680], ["Eski", null, 670]]);
  assert.equal(d.karOrani, null);
});

test("aynı paketteki ürünler hizmet bedelini böler, adet maliyeti çarpar", () => {
  const d = donemKari([s({ kargo: 60 }), s({ barkod: "B", kargo: 60, adet: 2 })], [], 0, { A: { ad: "A", tasarim: "A", maliyet: 100 }, B: { ad: "B", tasarim: "B", maliyet: 100 } }, ayar);
  assert.deepEqual([d.hizmet, d.kargo, d.bilinen.maliyet, d.bilinen.kar], [10, 100, 300, 1190]);
});

test("iade gidiş dönüş kargosudur; iptal ve süren sipariş hesaba girmez", () => {
  const d = donemKari([s({ durum: "İade Edildi" }), s({ paket: "2", durum: "İPTAL EDİLDİ" }), s({ paket: "3", kargo: null }), s({ paket: "4", durum: "Taşıma Durumunda" })], [], 50, {}, ayar);
  assert.deepEqual(d.sayi, { tamam: 0, bekliyor: 2, iade: 1, iptal: 1 });
  assert.deepEqual([d.reklamPayi, d.iadeGideri, d.kalan], [null, 200, -250]);
  assert.equal(siparisDurumu(s({ durum: "Teslim Edilemedi" })), "bekliyor");
});

test("reklam harcaması dönemle kesişen günlere yazılır", () => {
  assert.equal(donemHarcamasi(r({}), "2027-01-06", "2027-01-31"), 200);
  assert.equal(donemHarcamasi(r({}), "2027-01-08", "2027-01-31"), 0);
  assert.equal(donemHarcamasi(r({ rapor: null }), "2027-01-01", "2027-01-31"), 0);
  // Bitişi yazmayan reklam: 450 ÷ 200 → 3 gün.
  assert.equal(reklamSonu(r({ bitis: null, rapor: { ...rapor, harcanan: 450, gunluk: 200 } })), "2027-01-03");
  assert.equal(reklamSonu(r({ bitis: null })), "2027-01-01");
  // Süren reklamda harcama rapor gününe kadardır.
  assert.equal(reklamSonu(r({ rapor_zamani: "2027-01-04T10:00:00Z" })), "2027-01-04");
});

test("yalnızca bütün ürünleri eski olan reklam ayrılır", () => {
  const mi = (...icerikler: string[]) => eskiReklamMi({ rapor: { ...rapor, icerikler } }, new Set(["1", "2"]));
  assert.deepEqual([mi("1", "2"), mi("1", "9"), mi("9"), mi(), eskiReklamMi({ rapor: null }, new Set())], [true, false, false, false, false]);
});

test("reklam sonucu az veride hüküm vermez, harcamasını çıkarmayan zarardır", () => {
  const karar = (x: Partial<ReklamRaporu>, oran: number | null) => reklamSonucu({ ...rapor, ...x }, oran).karar;
  assert.deepEqual([karar({}, 0.2), karar({}, 0.05), karar({}, null), karar({ satis: 3 }, 0.2), karar({ satis: 0, ciro: 0 }, null), karar({ harcanan: 0 }, 0.2)], ["kârlı", "zarar", "kâr bilinmiyor", "az satış", "zarar", "harcama yok"]);
  assert.equal(reklamSonucu(rapor, 0.2).kar, 700);
});

const i = (x: Partial<Iade>): Iade => ({ siparis_no: "S1", barkod: "A", iade_tarihi: "2027-01-10", siparis_tarihi: "2027-01-05", sebep: "Beğenmedim", durum: "Onaylandı", urun: "Eski", adet: 1, kargo: 60, ...x });
const A = { A: { ad: "Tablo 40 × 60", tasarim: "Tablo", maliyet: 100 } };

test("teslim edilmiş görünse de iade kaydı olan ürün satıştan düşer", () => {
  // 2 adetin biri iade: kalan 1200 → 1000 − 200 − 100 − 10 − 100 = 590; iade: gidiş 100 + dönüş 50.
  const d = donemKari([s({ adet: 2, tutar: 2600, indirim: 200, kargo: 240 })], [i({})], 0, A, ayar);
  assert.deepEqual([d.sayi.tamam, d.sayi.iade, d.bilinen.kar, d.iadeGideri], [1, 1, 440, 150]);
  // Dönüş kargosu faturalanmadıysa gidiş kadar sayılır.
  assert.equal(donemKari([s({})], [i({ kargo: null })], 0, A, ayar).iadeGideri, 200);
});

test("kargo tazmini, onaysız ve başka siparişin iadesi orana girmez", () => {
  const iadeler = [i({ sebep: "Tazmin" }), i({ siparis_no: "S2", durum: "Reddedildi" }), i({ siparis_no: "S9" })];
  const o = iadeOzeti([s({}), s({ paket: "2", siparis_no: "S2" })], iadeler, A, 20);
  assert.deepEqual([o.satilan, o.iade, o.oran, o.tazmin, o.bekleyen, o.siparissiz], [2, 0, 0, 1, 1, 1]);
  assert.equal(donemKari([s({ siparis_no: null })], [i({})], 0, A, ayar).sayi.iade, 0);
});

test("tasarımın iade oranı bütün ölçülerden hesaplanır, az satış işaretlenmez", () => {
  const siparisler = Array.from({ length: 12 }, (_, n) => s({ paket: String(n), siparis_no: `S${n}` }));
  const iadeler = [1, 2, 3].map((n) => i({ siparis_no: `S${n}`, sebep: n < 3 ? "Beğenmedim" : "Kusurlu" }));
  const [u] = iadeOzeti(siparisler, iadeler, A, 20).urunler;
  assert.deepEqual([u.ad, u.oran, u.incele, u.gider, u.sebepler], ["Tablo", 25, true, 450, [["Beğenmedim", 2], ["Kusurlu", 1]]]);
  assert.equal(iadeOzeti(siparisler.slice(0, 5), iadeler, A, 20).urunler[0].incele, false);
  assert.deepEqual(iadeOzeti([s({ durum: "İade Edildi" })], [], A, 20).urunler[0].sebepler, [["Sebep yüklenmedi", 1]]);
});
