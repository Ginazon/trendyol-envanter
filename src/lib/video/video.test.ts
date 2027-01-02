import assert from "node:assert/strict";
import { test } from "node:test";
import { BOY, butun, duraklar, EN, kamera, odakla, sinirla } from "./kamera.ts";
import { bolumOner, cevrele, EN_COK_SAYFA, parca, satirla, sigar, sayfalar } from "./kolaj.ts";
import { altyazi, altyaziBol, arastirmaIstemi, KAPANIS, type Senaryo, senaryoIstemi, senaryoOku, senaryoUyarilari, sesUcreti, zamanla } from "./senaryo.ts";

const dikey = { en: 3143, boy: 5146 };
const yatay = { en: 6000, boy: 4000 };
const ham = (x: object = {}) => ({
  tur: "bilgi", kanca: { ust: "Bu tabloda", buyuk: "3 gizli detay", alt: "Görüyor musunuz?" }, odaMetni: "Evinizde.", gonderi: "Metin #tablo",
  bolumler: [{ metin: "Bir \"soru\".", etiket: "", odaklar: [] }, { metin: "İki.", etiket: "1. detay", odaklar: [{ box_2d: [100, 200, 300, 400], isaretli: true }, { box_2d: [5, 5, 5, 9], isaretli: true }] }, { metin: "Üç.", etiket: "", odaklar: [] }], ...x,
});

test("senaryo doğrulanır, bozuk kutu atılır, kapanış eklenir", () => {
  const s = senaryoOku(ham())!;
  assert.deepEqual(s.kanca, ["BU TABLODA", "3 GİZLİ DETAY", "Görüyor musunuz?"]);
  assert.equal(s.bolumler[0].metin, "Bir soru.");
  assert.deepEqual([s.bolumler[1].etiket, s.bolumler[1].odaklar], ["1. DETAY", [{ kutu: [100, 200, 300, 400], isaretli: true }]]);
  assert.equal(s.kapanis, KAPANIS);
  for (const x of [{ tur: "haber" }, { bolumler: [] }, { odaMetni: "" }, { kanca: null }]) assert.equal(senaryoOku(ham(x)), null);
  assert.equal(senaryoOku(null), null);
});

test("bilgi yoksa masal istenir, varsa notlarla sınırlanır", () => {
  const g = { ad: "Deneme", not: "", tarz: "merak" as const };
  assert.match(senaryoIstemi({ ...g, arastirma: "Klimt, 1910", masal: false }), /"bilgi" olsun[\s\S]*Klimt, 1910/);
  for (const x of [{ arastirma: "BİLİNMİYOR", masal: false }, { arastirma: "", masal: false }, { arastirma: "Klimt, 1910", masal: true }]) {
    const istem = senaryoIstemi({ ...g, ...x });
    assert.match(istem, /"masal" olsun/);
    assert.match(istem, /hat veya tuğrayı/);
    assert.doesNotMatch(istem, /Klimt, 1910/);
  }
  assert.match(arastirmaIstemi("The Embrace", ""), /The Embrace/);
});

test("satış iddiası ve kısa metin uyarılır", () => {
  const s: Senaryo = { ...senaryoOku(ham())!, odaMetni: "Ücretsiz kargo ile orijinal tablo." };
  const u = senaryoUyarilari(s).join(";");
  assert.match(u, /kısa/);
  assert.match(u, /kargo, ücretsiz, orijinal/);
});

test("altyazı satırları sığar ve metni eksiksiz taşır", () => {
  const m = "Gustav Klimt onu 1910'da, Brüksel'deki Stoclet Sarayı'nın yemek odası için tasarladı. Peki bu çift kim? Kesin bilinmiyor.";
  const s = altyaziBol(m);
  assert.equal(s.join(" "), m);
  assert.ok(s.every((x) => x.length <= 32), s.join("|"));
  assert.deepEqual(altyaziBol("Bir de balık."), ["Bir de balık."]);
});

test("bölümler boşluksuz sıralanır, altyazı konuşmayla başlar ve biter", () => {
  const { bolumler, toplam } = zamanla([3, 5, 2]);
  assert.equal(bolumler[0].giris, 0);
  assert.equal(bolumler[0].cikis, bolumler[1].giris);
  assert.equal(bolumler[2].cikis, toplam);
  assert.ok(Math.abs(toplam - (0.25 + 10 + 2 * 0.38 + 2.6)) < 1e-9);
  const z = bolumler[1];
  assert.deepEqual([z.bas, z.son - 0.01, z.son + 1].map((t) => altyazi(["ilk satır", "son satır"], z, t)), ["ilk satır", "son satır", null]);
});

test("kamera resmin dışına çıkmaz", () => {
  for (const r of [dikey, yatay]) {
    for (const k of [[0, 0, 60, 60], [940, 940, 1000, 1000], [0, 0, 1000, 1000], [400, 300, 600, 500]] as const) {
      const g = sinirla(r, odakla(r, [...k]));
      assert.ok(g.x - g.en / 2 >= -0.01 && g.x + g.en / 2 <= r.en + 0.01);
      assert.ok(g.y - (g.en * BOY) / EN / 2 >= -0.01 && g.y + (g.en * BOY) / EN / 2 <= r.boy + 0.01);
    }
  }
  // Dikey resim ekranı kaplar, yatay resim eni boyunca tam görünür.
  assert.ok((butun(dikey).en * BOY) / EN <= dikey.boy + 0.01);
  assert.equal(butun(yatay).en, yatay.en);
});

test("kamera açılışta tarza göre, çok detayda sırayla hareket eder", () => {
  const b = { metin: "", etiket: "", odaklar: [{ kutu: [100, 100, 200, 200] as [number, number, number, number], isaretli: true }] };
  const z = zamanla([6]).bolumler[0];
  assert.ok(kamera(duraklar(dikey, b, 0, "merak"), z, 0, "ilk").en < kamera(duraklar(dikey, b, 0, "merak"), z, 1.2, "ilk").en);
  assert.ok(kamera(duraklar(dikey, b, 0, "hikaye"), z, 0, "ilk").en > kamera(duraklar(dikey, b, 0, "hikaye"), z, 1.2, "ilk").en);
  const iki = duraklar(dikey, { ...b, odaklar: [...b.odaklar, { kutu: [700, 700, 800, 800], isaretli: true }] }, 3, "merak");
  assert.deepEqual([kamera(iki, z, 0.1, "atla"), kamera(iki, z, z.cikis - 0.1, "atla")].map((g) => Math.round(g.y)), iki.map((g) => Math.round(g.y)));
});

test("bir dakikalık sesin ücreti üç sent dolayındadır", () => assert.ok(Math.abs(sesUcreti(60) - 0.027) < 1e-9));

test("resmin çoğunu kaplayan kutu genel bakış sayılır, art arda gelenler farklı hareket eder", () => {
  const b = { metin: "", etiket: "", odaklar: [{ kutu: [50, 50, 950, 950] as [number, number, number, number], isaretli: true }] };
  for (const r of [dikey, yatay]) {
    const hareket = [3, 4, 5].map((n) => duraklar(r, b, n, "merak"));
    assert.deepEqual(hareket, [3, 4, 5].map((n) => duraklar(r, { ...b, odaklar: [] }, n, "merak")));
    assert.equal(new Set(hareket.map((h) => JSON.stringify(h))).size, 3);
    for (const g of hareket[2]) assert.ok(g.x - g.en / 2 >= -0.01 && g.x + g.en / 2 <= r.en + 0.01);
  }
});

test("kaydırmalı gönderi: bölüm önerisi, sayfa sınırı, oda yoksa kapanış", () => {
  const b = (metin: string, odak: boolean, etiket = "") => ({ metin: metin.padEnd(30, "."), etiket, odaklar: odak ? [{ kutu: [100, 100, 200, 200] as [number, number, number, number], isaretli: true }] : [] });
  const s: Senaryo = { ...senaryoOku(ham())!, bolumler: [b("Kanca", true), b("Bütün", false), b("Genel", false), b("A", true), { ...b("x", true), metin: "Bir de balık." }, b("B", true), b("Yorum", false, "YORUMLARA YAZIN")] };
  assert.deepEqual(bolumOner(s), [1, 3, 5]);
  assert.deepEqual(bolumOner({ ...s, tur: "masal" }), [1, 2, 3, 5]);
  const cok = sayfalar([1, 2, 3, 4, 5, 6, 7, 8, 9], 3);
  assert.equal(cok.length, EN_COK_SAYFA);
  assert.deepEqual(cok.slice(-3), [{ tur: "oda", no: 0, son: false }, { tur: "oda", no: 1, son: false }, { tur: "oda", no: 2, son: true }]);
  assert.deepEqual(sayfalar([1], 0).at(-1), { tur: "oda", no: 0, son: true });
  assert.deepEqual(sayfalar([1], 5).slice(-1), [{ tur: "oda", no: 4, son: true }]);
});

test("kaydırmalı gönderi: parça resmin içinde ve doğru oranda, kutuyu kapsar", () => {
  for (const r of [dikey, yatay]) for (const k of [[0, 0, 60, 60], [940, 940, 1000, 1000], [400, 300, 600, 500]] as [number, number, number, number][]) {
    const p = parca(r, 0.9, k);
    assert.ok(p.x >= 0 && p.y >= 0 && p.x + p.en <= r.en + 1e-6 && p.y + p.boy <= r.boy + 1e-6);
    assert.ok(Math.abs(p.en / p.boy - 0.9) < 1e-9);
    assert.ok(p.x <= (k[1] / 1000) * r.en + 1e-6 && p.x + p.en >= (k[3] / 1000) * r.en - 1e-6 && p.y <= (k[0] / 1000) * r.boy + 1e-6 && p.y + p.boy >= (k[2] / 1000) * r.boy - 1e-6);
  }
  assert.deepEqual(cevrele([[10, 20, 30, 40], [5, 25, 35, 30]]), [5, 20, 35, 40]);
  assert.deepEqual(satirla("bir iki üç dört", (x) => x.length, 7), ["bir iki", "üç dört"]);
  assert.deepEqual(satirla("aaaa bbbb cccc dd", (x) => x.length, 14), ["aaaa bbbb", "cccc dd"]);
  assert.deepEqual([sigar(dikey, 0.8, [100, 100, 900, 600]), sigar(dikey, 0.8, [100, 100, 400, 600]), sigar(yatay, 0.8, [100, 0, 400, 900])], [false, true, false]);
});
