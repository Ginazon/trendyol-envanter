import assert from "node:assert/strict";
import { test } from "node:test";
import { karHesapla, varsayilanAyar } from "./fiyat.ts";
import { bitisCoz, bittiMi, enKotuKatmanlar, guncelFiyat, indirimDurumu, indirimUygula, kampanyaAdiOku, type Promosyon, referansFiyat, teklifHesapla, temizTarih, yasalReferans } from "./kampanya.ts";

const ayar = { ...varsayilanAyar, hizmet: 12, hedef: 60, asgari: 30 };
const gider = { maliyet: 400, kargo: 100, komisyon: 20 };
const yuzde = (deger: number, trendyolPayi = 0) => ({ tur: "yuzde" as const, deger, altLimit: 0, trendyolPayi });
const tl = (deger: number, altLimit = 0, trendyolPayi = 0) => ({ tur: "tl" as const, deger, altLimit, trendyolPayi });

test("indirimler sırayla düşülür, Trendyol'un payı satıcıdan çıkmaz", () => {
  const t = teklifHesapla(1000, gider, [yuzde(10), tl(50)], ayar);
  assert.deepEqual([t.musteri, t.satici, t.kar], [850, 850, karHesapla(850, gider, ayar).kar]);
  const p = teklifHesapla(1000, gider, [yuzde(10, 50), tl(50, 0, 50)], ayar);
  assert.deepEqual([p.musteri, p.satici], [850, 925]);
});

test("sonuç zarar, asgari, hedef ve uygun olarak ayrılır", () => {
  // 1200 → %72,5; 1100 → %55,8; 950 → %30,8; 900 → %22,5; 700 → zarar
  assert.deepEqual([1200, 1100, 950, 900, 700].map((f) => teklifHesapla(f, gider, [], ayar).sonuc), ["uygun", "hedef", "hedef", "asgari", "zarar"]);
});

test("referans, başlangıçtan önceki on günün en düşük fiyatıdır", () => {
  const k = (fiyat: number, gun: string) => ({ fiyat, zaman: `${gun}T12:00:00+03:00` });
  // 1 Ocak'ta 1000; 10-14 Ocak 800; sonra yine 1000
  const gecmis = [k(1000, "2027-01-01"), k(800, "2027-01-10"), k(1000, "2027-01-14")];
  assert.deepEqual(referansFiyat(gecmis, "2027-01-20"), { fiyat: 800, tam: true });
  assert.deepEqual(referansFiyat(gecmis, "2027-01-24"), { fiyat: 800, tam: true });
  assert.deepEqual(referansFiyat(gecmis, "2027-01-25"), { fiyat: 1000, tam: true });
  assert.deepEqual(referansFiyat(gecmis, "2027-01-05"), { fiyat: 1000, tam: false });
  assert.equal(referansFiyat(gecmis, "2026-12-31"), null);
  assert.equal(temizTarih("2027-01-14"), "2027-01-25");
});

test("koşullu indirimde limitin altındaki ürüne sepet payı düşer", () => {
  assert.deepEqual(indirimUygula(1000, [tl(50, 500, 40)]), { musteri: 950, satici: 970 });
  assert.deepEqual(indirimUygula(250, [tl(50, 500)]), { musteri: 225, satici: 225 });
  assert.equal(indirimUygula(40, [tl(50)]).musteri, 0);
});

test("kampanya adından indirim ve Trendyol payı okunur", () => {
  assert.deepEqual(kampanyaAdiOku("Ev Ürünlerinde 500 TL Üzerine 50 TL İndirim! - %40 Trendyol Karşılamalı"), tl(50, 500, 40));
  assert.deepEqual(kampanyaAdiOku("Trendyol Plus Müşterilerine Özel Ev Ürünlerinde Ek 8% İndirim - 25% Trendyol Karşılamalı"), yuzde(8, 25));
  assert.deepEqual(kampanyaAdiOku("1.000 TL ve Üzeri 100 TL İndirim"), tl(100, 1000));
  assert.deepEqual(kampanyaAdiOku("Yılbaşı fırsatı"), yuzde(0));
});

const kampanya = (x: Partial<Promosyon>): Promosyon => ({ id: "1", tur: "kampanya", ad: "Sepet", trendyol_id: null, karar: "katildi", baslangic: "2027-01-01", bitis: "2027-01-10", katman: null, ayrinti: {}, urunler: [{ barkod: "A", fiyat: 1000, musteri: 900 }], ...x });

test("katılınan kampanyanın fiyatı sonraki 10 gün referans olur", () => {
  const gecmis = [{ fiyat: 1000, zaman: "2026-12-01T12:00:00+03:00" }];
  const bak = (p: Partial<Promosyon>, barkod: string, gun: string) => yasalReferans(gecmis, [kampanya(p)], barkod, gun)?.fiyat;
  assert.equal(bak({}, "A", "2027-01-20"), 900);
  assert.equal(bak({}, "A", temizTarih("2027-01-10")), 1000);
  assert.equal(bak({}, "B", "2027-01-20"), 1000);
  assert.equal(bak({ karar: "bekliyor" }, "A", "2027-01-20"), 1000);
});

test("açılan kupon sonraki 10 gün referansı düşürür, kampanyayla çakışıyorsa ondan da düşer", () => {
  const gecmis = [{ fiyat: 1000, zaman: "2026-12-01T12:00:00+03:00" }];
  const kupon = (p: Partial<Promosyon> = {}) => kampanya({ tur: "kupon", ad: "Kupon", katman: tl(50), urunler: [], ...p });
  const bak = (liste: Promosyon[], gun = "2027-01-20", barkod = "A") => yasalReferans(gecmis, liste, barkod, gun);
  assert.deepEqual(bak([kupon()]), { fiyat: 950, tam: true, kampanya: "Kupon" });
  assert.equal(bak([kupon()], temizTarih(kupon().bitis))?.fiyat, 1000);
  assert.equal(bak([kupon({ karar: "bekliyor" })])?.fiyat, 1000);
  const ozel = kupon({ urunler: [{ barkod: "A", fiyat: 1000, musteri: 950 }] });
  assert.deepEqual([bak([ozel])?.fiyat, bak([ozel], "2027-01-20", "B")?.fiyat], [950, 1000]);
  // Birden çok kuponda en çok indireni; kampanya 900 + 50 kupon = 850.
  assert.equal(bak([kupon(), kupon({ katman: yuzde(8) })])?.fiyat, 920);
  assert.equal(bak([kampanya({}), kupon()])?.fiyat, 850);
  // Kampanya bittikten sonra açılan kupon normal fiyattan düşer; kampanya fiyatı en düşük kalır.
  assert.equal(bak([kampanya({}), kupon({ baslangic: "2027-01-12", bitis: "2027-01-15" })])?.fiyat, 900);
});

test("en kötü durumda aynı türden en pahalısı, farklı türlerin hepsi alınır", () => {
  const k = enKotuKatmanlar(1000, [
    { tur: "kampanya", ad: "Sepet", katman: tl(50, 500, 40) }, { tur: "kampanya", ad: "Sepet 2", katman: tl(50, 500) },
    { tur: "kampanya", ad: "Trendyol Plus Ek", katman: yuzde(8, 25) }, { tur: "kupon", ad: "Takip", katman: yuzde(5) }, { tur: "kupon", ad: "Hedef", katman: tl(100, 1000) },
  ]);
  assert.deepEqual(k, [tl(50, 500), yuzde(8, 25), tl(100, 1000)]);
});

test("gece yarısı biten kampanyanın son günü bir önceki gündür", () => {
  assert.deepEqual(bitisCoz("2027-01-01", "00:00"), { bitis: "2026-12-31", bitisSaati: null });
  assert.deepEqual(bitisCoz("2027-01-01", "18:00"), { bitis: "2027-01-01", bitisSaati: "18:00" });
  for (const saat of ["", "23:59", "99:99"]) assert.deepEqual(bitisCoz("2027-01-01", saat), { bitis: "2027-01-01", bitisSaati: null });
  assert.deepEqual(bitisCoz("", "00:00"), { bitis: "", bitisSaati: null });
});

test("kampanya bitiş saatinde biter, saat yoksa gün sonunda", () => {
  const p = (bitisSaati?: string) => ({ bitis: "2027-01-01", ayrinti: { bitisSaati } });
  assert.deepEqual(["2027-01-01T17:59", "2027-01-01T18:00", "2027-01-02T00:00"].map((s) => bittiMi(p("18:00"), s)), [false, true, true]);
  assert.deepEqual(["2027-01-01T23:59", "2027-01-02T00:00"].map((s) => bittiMi(p(), s)), [false, true]);
});

test("ürünün etiketleri yalnızca katılınan ve bitmemiş indirimlerden gelir", () => {
  const bak = (liste: Promosyon[], simdi: string, barkodlar = ["A", "B"]) => indirimDurumu(barkodlar, liste, simdi);
  const suren = bak([kampanya({})], "2027-01-05T10:00");
  assert.deepEqual([suren.etiketler.map((e) => [e.ad, e.barkod, e.basladi]), suren.dinlenme], [[["Sepet", 1, true]], temizTarih("2027-01-10")]);
  assert.deepEqual(bak([kampanya({ karar: "bekliyor" })], "2027-01-05T10:00"), { etiketler: [], dinlenme: null });
  assert.deepEqual(bak([kampanya({})], "2027-01-05T10:00", ["B"]), { etiketler: [], dinlenme: null });
  assert.equal(bak([kampanya({})], "2026-12-30T10:00").etiketler[0].basladi, false);
  // Bitince yasal hesabın temiz gününe kadar dinlenir.
  assert.deepEqual(bak([kampanya({})], "2027-01-11T00:00"), { etiketler: [], dinlenme: temizTarih("2027-01-10") });
  assert.equal(bak([kampanya({})], `${temizTarih("2027-01-10")}T00:00`).dinlenme, null);
  // Kampanya bitmişken süren kupon uyarıyı kaldırmaz, uzatır.
  const ikisi = bak([kampanya({}), kampanya({ id: "3", tur: "kupon", ad: "Kupon", urunler: [], baslangic: "2027-01-09", bitis: "2027-01-20" })], "2027-01-12T10:00");
  assert.deepEqual([ikisi.etiketler.map((e) => e.ad), ikisi.dinlenme], [["Kupon"], temizTarih("2027-01-20")]);
  const kupon = kampanya({ id: "2", tur: "kupon", ad: "Kupon", urunler: [] });
  assert.equal(bak([kupon], "2027-01-05T10:00").etiketler[0].barkod, 2);
  assert.deepEqual(bak([{ ...kupon, ayrinti: { kapsam: "Belirli Ürünler" } }], "2027-01-05T10:00").etiketler, []);
});

test("güncel fiyat süren kampanyadan gelir, kupon ayrı verilir", () => {
  const simdi = "2027-01-05T10:00";
  const kupon = (x: Partial<Promosyon> = {}) => kampanya({ id: "2", tur: "kupon", ad: "Kupon", katman: tl(50, 800), urunler: [], ...x });
  assert.deepEqual(guncelFiyat("A", 1000, [kampanya({})], simdi), { satis: 900, kuponlu: null });
  assert.deepEqual(guncelFiyat("B", 1000, [kampanya({})], simdi), { satis: 1000, kuponlu: null });
  assert.deepEqual(guncelFiyat("A", 1000, [kampanya({}), kupon()], simdi), { satis: 900, kuponlu: 850 });
  // Alt limite ulaşmayan ölçüde, başlamamış, bitmiş veya katılınmamış kayıtta fiyat değişmez.
  assert.deepEqual(guncelFiyat("B", 700, [kupon()], simdi), { satis: 700, kuponlu: null });
  for (const p of [kampanya({ karar: "bekliyor" }), kampanya({ baslangic: "2027-01-06" }), kampanya({ bitis: "2027-01-04" })])
    assert.equal(guncelFiyat("A", 1000, [p], simdi).satis, 1000);
});
