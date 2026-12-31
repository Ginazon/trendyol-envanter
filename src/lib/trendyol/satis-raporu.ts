import type { Iade, ReklamRaporu, ReklamTuru, Siparis } from "../karlilik.ts";
import { DosyaHatasi } from "./ice-aktar.ts";
import { raporSayisi, raporTarihi, tabloOku } from "./kupon-raporu.ts";

export type ReklamSatiri = { tur: ReklamTuru; ad: string; baslangic: string; bitis: string | null; butce: number | null; rapor: ReklamRaporu };

const kurus = (n: number) => Math.round(n * 100) / 100;

function okuyucu(basliklar: string[], s: unknown[], satirNo: number) {
  const ham = (ad: string) => {
    const i = basliklar.indexOf(ad);
    if (i < 0) throw new DosyaHatasi(`"${ad}" sütunu bulunamadı.`);
    return s[i];
  };
  const hata = (ad: string) => new DosyaHatasi(`Satır ${satirNo}: "${ad}" okunamadı ("${ham(ad)}").`);
  const bosOlabilir = (ad: string) => {
    const n = raporSayisi(ham(ad));
    if (n === undefined) throw hata(ad);
    return n;
  };
  return {
    metin: (ad: string) => String(ham(ad) ?? "").trim(),
    bosOlabilir,
    sayi: (ad: string) => {
      const n = bosOlabilir(ad);
      if (n === null) throw hata(ad);
      return n;
    },
    tarih: (ad: string) => {
      const t = raporTarihi(ham(ad));
      if (!t) throw hata(ad);
      return t;
    },
  };
}

/** Sipariş raporundan yalnızca kâr için gereken sütunları alır. Ad, adres, telefon ve vergi sütunları hiç okunmaz (K-62). */
function siparisler(basliklar: string[], satirlar: unknown[][], ilkNo: number): Siparis[] {
  const hepsi = satirlar.flatMap((s, i) => {
    if (s.every((h) => h === null || h === "")) return [];
    const o = okuyucu(basliklar, s, ilkNo + i);
    const [paket, barkod] = [o.metin("Paket No"), o.metin("Barkod")];
    if (!paket || !barkod) throw new DosyaHatasi(`Satır ${ilkNo + i}: paket numarası veya barkod boş.`);
    return [{
      paket, siparis_no: o.metin("Sipariş Numarası") || null, barkod, tarih: o.tarih("Sipariş Tarihi"), durum: o.metin("Sipariş Statüsü"), urun: o.metin("Ürün Adı").slice(0, 200) || barkod,
      adet: o.sayi("Adet"), tutar: o.sayi("Satış Tutarı"), indirim: o.bosOlabilir("İndirim Tutarı") ?? 0, komisyon: o.sayi("Komisyon Oranı"),
      // 0 da "henüz faturalanmadı" demektir.
      kargo: o.bosOlabilir("Faturalanan Kargo Tutarı") || null,
    }];
  });
  // Kargo tutarı paketin tamamınındır ve her satırda tekrarlanır.
  const paketSatiri: Record<string, number> = {};
  for (const s of hepsi) paketSatiri[s.paket] = (paketSatiri[s.paket] ?? 0) + 1;
  const tekil = new Map<string, Siparis>();
  for (const s of hepsi) {
    const kargo = s.kargo === null ? null : s.kargo / paketSatiri[s.paket];
    const k = `${s.paket}|${s.barkod}`;
    const onceki = tekil.get(k);
    tekil.set(k, onceki ? { ...onceki, adet: onceki.adet + s.adet, tutar: onceki.tutar + s.tutar, indirim: onceki.indirim + s.indirim, kargo: kargo === null || onceki.kargo === null ? null : onceki.kargo + kargo } : { ...s, kargo });
  }
  return [...tekil.values()].map((s) => ({ ...s, tutar: kurus(s.tutar), indirim: kurus(s.indirim), kargo: s.kargo === null ? null : kurus(s.kargo) }));
}

/** Müşteri adı ve notu okunmaz (K-63). */
function iadeler(basliklar: string[], satirlar: unknown[][]): Iade[] {
  const tekil = new Map<string, Iade>();
  satirlar.forEach((s, i) => {
    if (s.every((h) => h === null || h === "")) return;
    const o = okuyucu(basliklar, s, i + 2);
    const iade: Iade = {
      siparis_no: o.metin("Sipariş Numarası"), barkod: o.metin("Barkod"), iade_tarihi: o.tarih("İade Talep Tarihi"), siparis_tarihi: o.tarih("Sipariş Tarihi"),
      sebep: o.metin("İade Sebebi").slice(0, 200) || "Belirtilmemiş", durum: o.metin("Durum") || "Belirtilmemiş", urun: o.metin("Ürün Adı").slice(0, 200) || o.metin("Barkod"),
      adet: o.sayi("Adet"),
      // Fatura kesilmeden burada tutar yerine yazı bulunur.
      kargo: raporSayisi(o.metin("Faturalanan Kargo Tutarı")) || null,
    };
    if (!iade.siparis_no || !iade.barkod) throw new DosyaHatasi(`Satır ${i + 2}: sipariş numarası veya barkod boş.`);
    const k = `${iade.siparis_no}|${iade.barkod}|${iade.iade_tarihi}`;
    const onceki = tekil.get(k);
    tekil.set(k, onceki ? { ...onceki, adet: onceki.adet + iade.adet, kargo: onceki.kargo === null || iade.kargo === null ? null : kurus(onceki.kargo + iade.kargo) } : iade);
  });
  return [...tekil.values()];
}

function reklamlar(tur: ReklamTuru, basliklar: string[], satirlar: unknown[][]): ReklamSatiri[] {
  return satirlar.flatMap((s, i) => {
    if (s.every((h) => h === null || h === "")) return [];
    const o = okuyucu(basliklar, s, i + 2);
    const bitis = o.metin("Bitiş Tarihi");
    const influencer = tur === "influencer";
    const sayi = (ad: string) => o.bosOlabilir(ad);
    return [{
      tur, ad: o.metin("Reklam Adı").slice(0, 200), baslangic: o.tarih("Başlangıç Tarihi"), bitis: !bitis || bitis === "-" ? null : o.tarih("Bitiş Tarihi"),
      butce: influencer ? null : sayi("Toplam Bütçe"),
      rapor: {
        durum: o.metin("Reklam Statüsü"),
        harcanan: kurus(sayi(influencer ? "Ödenecek Tutar" : "Harcanan Bütçe") ?? 0),
        gunluk: influencer ? null : sayi("Günlük Bütçe"),
        tiklama: sayi(influencer ? "Link Ziyareti" : "Tıklanma"),
        goruntulenme: influencer ? null : sayi("Görüntülenme"),
        satis: sayi(influencer ? "Satış Adedi" : "Toplam Satış Adedi") ?? 0,
        ciro: sayi(influencer ? "Reklam Cirosu" : "Toplam Reklam Cirosu") ?? 0,
        icerikler: influencer ? [] : o.metin("Ürün ContentId Listesi").split(",").map((x) => x.trim()).filter((x) => /^\d+$/.test(x)),
      },
    }];
  });
}

/** Sipariş, iade ve üç reklam raporunu başlıklarından tanıyıp okur. Tarayıcıda çalışır; dosyanın kendisi sunucuya gitmez. */
export function satisRaporuOku(dosya: Uint8Array): { siparisler: Siparis[]; iadeler: Iade[]; reklamlar: ReklamSatiri[] } {
  const tablo = tabloOku(dosya);
  const satir = (i: number) => (tablo[i] ?? []).map((h) => String(h ?? "").trim());
  // Sipariş raporunun ilk satırı bir uyarı yazısıdır.
  const s = [0, 1, 2].find((i) => satir(i).includes("Paket No") && satir(i).includes("Barkod"));
  if (s !== undefined) return { siparisler: siparisler(satir(s), tablo.slice(s + 1), s + 2), iadeler: [], reklamlar: [] };
  const b = satir(0);
  if (b.includes("İade Sebebi")) return { siparisler: [], iadeler: iadeler(b, tablo.slice(1)), reklamlar: [] };
  const tur: ReklamTuru | null = !b.includes("Reklam Adı") ? null : b.includes("Ödenecek Tutar") ? "influencer" : b.includes("Doğrudan Satış Adedi") ? "urun" : b.includes("Kelime Sayısı") ? "magaza" : null;
  if (!tur) throw new DosyaHatasi("Bu bir sipariş, iade veya reklam raporu değil.");
  return { siparisler: [], iadeler: [], reklamlar: reklamlar(tur, b, tablo.slice(1)) };
}
