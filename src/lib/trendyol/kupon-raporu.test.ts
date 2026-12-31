import assert from "node:assert/strict";
import { test } from "node:test";
import * as XLSX from "xlsx";
import { kuponRaporuOku, raporAnahtarlari, raporSayisi, raporTarihi } from "./kupon-raporu.ts";

const yap = (t: unknown[][]) => new Uint8Array(XLSX.write(XLSX.utils.book_new(XLSX.utils.aoa_to_sheet(t), "rapor"), { type: "array", bookType: "xlsx" }));
const takip = ["Kupon Başlangıç Tarihi", "Kupon Bitiş Tarihi", "Kupon Durumu", "Kupon Kapsamı", "Kupon Bilgileri - İndirim Tutarı", "Kupon Bilgileri - İndirim Oranı", "Kupon Bilgileri - Maksimum Kupon Tutarı", "Kupon Bilgileri - Alt Limit", "Kazanılan Takipçi", "Kullanılan Adet", "Kullanma Limiti", "Harcanan Bütçe", "Brüt Sipariş Adedi", "Brüt Satış Adedi", "Brüt Ciro"];

test("rapor sayıları ve tarihleri farklı yazımlarda okunur", () => {
  assert.deepEqual(["1.234,50 TL", "%12,5", "2469.9", "1.000 ₺", "-", null, 7, "abc"].map(raporSayisi), [1234.5, 12.5, 2469.9, 1000, null, null, 7, undefined]);
  assert.deepEqual(["31.12.2026 14:00", "2027-01-05T08:00:00", "1/2/2027", 46387, "yarın", ""].map(raporTarihi), ["2026-12-31", "2027-01-05", "2027-02-01", "2026-12-31", null, null]);
});

test("boş rapor türüyle tanınır, dolu satır kupona çevrilir", () => {
  assert.deepEqual(kuponRaporuOku(yap([takip])), { tur: "takip", satirlar: [] });
  const satir = ["01-01-2027", "15-01-2027", "Aktif", "Tüm Ürünler", "50 TL", null, null, "1.000 TL", 12, 8, 100, "400 TL", 8, 9, "11.250,00 TL"];
  const { satirlar } = kuponRaporuOku(yap([takip, satir, satir, satir.with(10, 200)]));
  assert.deepEqual(satirlar[0], {
    tur: "takip", baslangic: "2027-01-01", bitis: "2027-01-15", kapsam: "Tüm Ürünler", adet: 100,
    katman: { tur: "tl", deger: 50, altLimit: 1000, trendyolPayi: 0, enCok: null },
    rapor: { durum: "Aktif", limit: 100, kullanilan: 8, toplanan: null, harcanan: 400, siparis: 8, satis: 9, ciro: 11_250, takipci: 12, yorum: null },
  });
  const [a, b, c] = raporAnahtarlari(satirlar);
  assert.ok(c.endsWith("|200"));
  assert.equal(b, `${a}|2`);
});

test("yabancı dosya ve okunamayan hücre açık mesaj verir", () => {
  assert.throws(() => kuponRaporuOku(yap([["Barkod"], ["A"]])), /kupon raporu değil/);
  assert.throws(() => kuponRaporuOku(yap([takip, ["bilinmiyor"]])), /satırı 2: "Kupon Başlangıç Tarihi" okunamadı \("bilinmiyor"\)/);
});
