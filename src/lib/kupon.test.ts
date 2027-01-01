import assert from "node:assert/strict";
import { test } from "node:test";
import { karHesapla, varsayilanAyar } from "./fiyat.ts";
import { indirimUygula } from "./kampanya.ts";
import { ayniKupon, indirimPayi, kuponAdi, type KuponRaporu, kuponSonucu, kuponSorunu, kuponToplamlari } from "./kupon.ts";

const gider = { maliyet: 400, kargo: 100, komisyon: 20 };
const olculer = [{ ad: "40 × 60", fiyat: 1000, gider }, { ad: "80 × 120", fiyat: 2500, gider: { ...gider, maliyet: 900 } }];
const rapor = (x: Partial<KuponRaporu>): KuponRaporu => ({ durum: "", kullanilan: 10, limit: null, toplanan: null, harcanan: 500, siparis: 10, satis: 10, ciro: 10_500, takipci: null, yorum: null, ...x });

test("kupon kârı en yakın ölçünün maliyetiyle, harcanan bütçe düşülerek hesaplanır", () => {
  const s = kuponSonucu(rapor({}), olculer, varsayilanAyar)!;
  assert.equal(s.olcu, "40 × 60");
  assert.equal(s.kar, Math.round(karHesapla(1000, gider, varsayilanAyar).kar * 1000) / 100);
  assert.equal(s.kuponsuz, Math.round(karHesapla(1050, gider, varsayilanAyar).kar * 1000) / 100);
  assert.ok(Math.abs(s.basaBas! - (1 - s.kar / s.kuponsuz) * 100) < 1e-9);
});

test("satış yoksa sonuç yok, zararda başa baş yok", () => {
  assert.equal(kuponSonucu(rapor({ satis: 0 }), olculer, varsayilanAyar), null);
  const z = kuponSonucu(rapor({ harcanan: 6000 }), olculer, varsayilanAyar)!;
  assert.ok(z.kar < 0 && z.basaBas === null);
});

test("yüzde kuponda en çok indirim tutarı aşılmaz", () => {
  const k = { tur: "yuzde" as const, deger: 10, altLimit: 0, trendyolPayi: 0 };
  assert.equal(indirimUygula(2000, [{ ...k, enCok: 100 }]).musteri, 1900);
  assert.equal(indirimUygula(500, [{ ...k, enCok: 100 }]).musteri, 450);
  assert.equal(indirimUygula(2000, [{ ...k, enCok: null }]).musteri, 1800);
});

test("kuponlar türüne göre toplanır", () => {
  const [a, b] = kuponToplamlari([{ ad: "Takip", rapor: rapor({ harcanan: 0.1, ciro: 100, takipci: 4 }) }, { ad: "Ürün", rapor: rapor({}) }, { ad: "Takip", rapor: rapor({ harcanan: 0.2, ciro: 100, takipci: 6 }) }]);
  assert.deepEqual([a.ad, b.ad, b.kupon, b.harcanan, b.takipci, b.kullanilan], ["Ürün", "Takip", 2, 0.3, 10, 20]);
  assert.equal(indirimPayi({ harcanan: 25, ciro: 1000 }), 2.5);
  assert.equal(indirimPayi({ harcanan: 0, ciro: 0 }), null);
});

test("Trendyol'un kupon sınırları denetlenir", () => {
  const tl = (deger: number, altLimit = 0) => ({ tur: "tl" as const, deger, altLimit });
  const yuzde = (deger: number) => ({ tur: "yuzde" as const, deger, altLimit: 0 });
  assert.equal(kuponSorunu("urun", tl(100, 900), 10), null);
  assert.equal(kuponSorunu("yorum", tl(25), null), null);
  assert.equal(kuponSorunu("takip", yuzde(80), 5000), null);
  for (const [tur, katman, adet] of [["urun", tl(0), 10], ["urun", tl(900, 900), 10], ["urun", tl(50, 500), 9], ["hedef", tl(50, 500), 5001], ["takip", tl(50, 500), null], ["takip", yuzde(81), 10], ["hedef", yuzde(10), 10]] as const)
    assert.ok(kuponSorunu(tur, katman, adet), `${tur} ${katman.deger} ${adet}`);
});

test("rapordaki kupon panelde kaydedilenle eşleşir", () => {
  const katman = { tur: "tl" as const, deger: 50, altLimit: 500, trendyolPayi: 0 };
  const k = { ad: "Üründen Kazan", baslangic: "2027-01-01", bitis: "2027-01-30", katman, ayrinti: {} };
  const s = { tur: "urun" as const, baslangic: "2027-01-01", bitis: "2027-01-30", katman };
  assert.ok(ayniKupon(k, s) && ayniKupon({ ...k, ad: "Ürüne özel kupon" }, s) && ayniKupon({ ...k, bitis: "2027-01-29" }, s));
  assert.ok(!ayniKupon({ ...k, bitis: "2027-01-28" }, s) && !ayniKupon(k, { ...s, tur: "takip" }) && !ayniKupon(k, { ...s, katman: { ...katman, altLimit: 400 } }));
  assert.ok(ayniKupon({ ...k, ad: "Takipçi Kazan", bitis: "2099-12-31", ayrinti: { tekrar: { ilkBitis: "2027-01-30" } } }, { ...s, tur: "takip" }));
  assert.ok(ayniKupon({ ...k, ad: kuponAdi("Yorum yap kazan kuponu") }, { ...s, tur: "yorum", bitis: "2027-01-20", katman: { ...katman, altLimit: 0 } }));
});
