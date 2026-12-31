import assert from "node:assert/strict";
import { test } from "node:test";
import * as XLSX from "xlsx";
import { satisRaporuOku } from "./satis-raporu.ts";

const yap = (t: unknown[][]) => new Uint8Array(XLSX.write(XLSX.utils.book_new(XLSX.utils.aoa_to_sheet(t), "rapor"), { type: "array", bookType: "xlsx" }));
const basliklar = ["Barkod", "Paket No", "Sipariş Numarası", "Sipariş Tarihi", "Alıcı", "Müşteri Telefon No", "Ürün Adı", "Sipariş Statüsü", "Komisyon Oranı", "Adet", "Satış Tutarı", "İndirim Tutarı", "Faturalanan Kargo Tutarı"];
const satir = (barkod: string, paket: string, kargo: string) => [barkod, paket, `S${paket}`, "05.01.2027 14:30", "Gizli Kişi", "5550000000", "Tablo", "Teslim Edildi", "21.0", "1", "1200.00", "50.00", kargo];

test("sipariş raporunda müşteri bilgisi alınmaz, paketin kargosu satırlara bölünür", () => {
  const { siparisler } = satisRaporuOku(yap([["Uyarı yazısı"], basliklar, satir("A", "1", "140.00"), satir("B", "1", "140.00"), satir("A", "2", "")]));
  assert.deepEqual(siparisler[0], { paket: "1", siparis_no: "S1", barkod: "A", tarih: "2027-01-05", durum: "Teslim Edildi", urun: "Tablo", adet: 1, tutar: 1200, indirim: 50, komisyon: 21, kargo: 70 });
  assert.deepEqual(siparisler.map((s) => s.kargo), [70, 70, null]);
  assert.ok(!JSON.stringify(siparisler).match(/Gizli|555/));
});

test("aynı paketteki tekrar eden barkod tek satır olur", () => {
  const { siparisler } = satisRaporuOku(yap([["Uyarı"], basliklar, satir("A", "1", "100.00"), satir("A", "1", "100.00")]));
  assert.deepEqual(siparisler.map((s) => [s.adet, s.tutar, s.kargo]), [[2, 2400, 100]]);
});

test("iade raporunda müşteri adı ve notu alınmaz, faturasız kargo boş kalır", () => {
  const b = ["Barkod", "Sipariş Numarası", "Sipariş Tarihi", "İade Talep Tarihi", "İade Sebebi", "Durum", "Müşteri Adı", "Ürün Adı", "Adet", "Faturalanan Kargo Tutarı", "Müşteri Notu"];
  const { iadeler, siparisler } = satisRaporuOku(yap([b, ["A", "S1", "01.01.2027 10:00", "05.01.2027 09:00", "Beğenmedim", "Onaylandı", "Gizli Kişi", "Tablo", "1", "Henüz fatura kesilmemiştir.", "gizli not"], ["B", "S1", "01.01.2027 10:00", "05.01.2027 09:00", "", "Onaylandı", "Gizli Kişi", "Tablo", "1", "98.40", ""]]));
  assert.deepEqual(iadeler[0], { siparis_no: "S1", barkod: "A", iade_tarihi: "2027-01-05", siparis_tarihi: "2027-01-01", sebep: "Beğenmedim", durum: "Onaylandı", urun: "Tablo", adet: 1, kargo: null });
  assert.deepEqual([iadeler[1].sebep, iadeler[1].kargo, siparisler.length], ["Belirtilmemiş", 98.4, 0]);
  assert.ok(!/gizli/i.test(JSON.stringify(iadeler)));
});

test("reklam raporu türüyle tanınır", () => {
  const inf = ["Reklam Adı", "Reklam Statüsü", "Başlangıç Tarihi", "Bitiş Tarihi", "Ödenecek Tutar", "Link Ziyareti", "Satış Adedi", "Reklam Cirosu"];
  const { reklamlar } = satisRaporuOku(yap([inf, ["Yaz", "Tamamlandı", "22-02-2027 10:00:00", "28-02-2027 23:59:59", "123,456 ₺ + KDV", "100", "2", "1.234,5"]]));
  assert.deepEqual(reklamlar[0], { tur: "influencer", ad: "Yaz", baslangic: "2027-02-22", bitis: "2027-02-28", butce: null, rapor: { durum: "Tamamlandı", harcanan: 123.46, gunluk: null, tiklama: 100, goruntulenme: null, satis: 2, ciro: 1234.5, icerikler: [] } });
  const urun = ["Reklam Adı", "Reklam Statüsü", "Başlangıç Tarihi", "Bitiş Tarihi", "Ürün ContentId Listesi", "Toplam Bütçe", "Günlük Bütçe", "Harcanan Bütçe", "Tıklanma", "Görüntülenme", "Doğrudan Satış Adedi", "Toplam Satış Adedi", "Toplam Reklam Cirosu"];
  const u = satisRaporuOku(yap([urun, ["Ürün", "Yetersiz Bakiye", "2027-01-02 12:01", "-", "12,34", "-", "200", "450", "500", "9000", "3", "5", "4.321,50"]])).reklamlar[0];
  assert.deepEqual([u.tur, u.bitis, u.butce, u.rapor.gunluk, u.rapor.harcanan, u.rapor.ciro, u.rapor.icerikler], ["urun", null, null, 200, 450, 4321.5, ["12", "34"]]);
});

test("yabancı dosya ve eksik sütun açık mesaj verir", () => {
  assert.throws(() => satisRaporuOku(yap([["Kupon"]])), /sipariş, iade veya reklam raporu değil/);
  assert.throws(() => satisRaporuOku(yap([["Uyarı"], ["Barkod", "Paket No"], ["A", "1"]])), /"Sipariş Numarası" sütunu bulunamadı/);
});
