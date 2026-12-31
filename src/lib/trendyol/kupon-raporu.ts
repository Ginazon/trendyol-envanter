import * as XLSX from "xlsx";
import type { Katman } from "../kampanya.ts";
import type { KuponRaporu, KuponTuru } from "../kupon.ts";
import { DosyaHatasi } from "./ice-aktar.ts";

export type RaporSatiri = { tur: KuponTuru; baslangic: string; bitis: string; kapsam: string; katman: Katman; adet: number | null; rapor: KuponRaporu };

/** Her raporu yalnızca kendisinde bulunan sütun tanıtır. */
const TANITICI: [KuponTuru, string][] = [["hedef", "Kuponun Tanımlandığı Kitle"], ["takip", "Kazanılan Takipçi"], ["yorum", "Yorum Sayısı"], ["urun", "Toplama Limiti"]];

/** "1.234,50 TL", "%12,5", "2469.9" ve sayı hücresi. Boş veya "-" null, okunamayan undefined. */
export function raporSayisi(h: unknown): number | null | undefined {
  if (typeof h === "number") return h;
  const s = String(h ?? "").replace(/\+\s*KDV|TL|₺|%|\s/gi, "");
  if (!s || s === "-") return null;
  if (/^\d{1,3}(\.\d{3})+(,\d+)?$/.test(s) || /^\d+,\d+$/.test(s)) return Number(s.replaceAll(".", "").replace(",", "."));
  return /^\d+(\.\d+)?$/.test(s) ? Number(s) : undefined;
}

/** "31.12.2026 14:00", "2026-12-31T…" ve Excel tarih hücresi; okunamazsa null. */
export function raporTarihi(h: unknown): string | null {
  if (typeof h === "number") {
    const d = XLSX.SSF.parse_date_code(h);
    return d ? `${d.y}-${String(d.m).padStart(2, "0")}-${String(d.d).padStart(2, "0")}` : null;
  }
  const s = String(h ?? "").trim();
  const [, g, a, y] = s.match(/^(\d{1,2})[./-](\d{1,2})[./-](\d{4})/) ?? [];
  const tarih = y ? `${y}-${a.padStart(2, "0")}-${g.padStart(2, "0")}` : s.match(/^\d{4}-\d{2}-\d{2}/)?.[0];
  return tarih && !Number.isNaN(Date.parse(tarih)) ? tarih : null;
}

/** İlk sayfanın bütün hücreleri; ilk satır başlıktır. */
export function tabloOku(dosya: Uint8Array): unknown[][] {
  try {
    const kitap = XLSX.read(dosya, { type: "array" });
    return XLSX.utils.sheet_to_json(kitap.Sheets[kitap.SheetNames[0]], { header: 1, defval: null });
  } catch {
    throw new DosyaHatasi("Dosya okunamadı; Trendyol'dan indirilen .xlsx dosyasını seçin.");
  }
}

/** Trendyol'un dört kupon raporundan birini okur. Kupon yoksa liste boştur. */
export function kuponRaporuOku(dosya: Uint8Array): { tur: KuponTuru; satirlar: RaporSatiri[] } {
  const tablo = tabloOku(dosya);
  const basliklar = (tablo[0] ?? []).map((h) => String(h ?? "").trim());
  const tur = TANITICI.find(([, ad]) => basliklar.includes(ad))?.[0];
  if (!tur || !basliklar.includes("Kupon Başlangıç Tarihi")) throw new DosyaHatasi("Bu bir kupon raporu değil.");

  const satirlar = tablo.slice(1).flatMap((s, i): RaporSatiri[] => {
    if (s.every((h) => h === null || h === "")) return [];
    const ham = (ad: string) => (basliklar.includes(ad) ? s[basliklar.indexOf(ad)] : null);
    const hata = (ad: string) => new DosyaHatasi(`Rapor satırı ${i + 2}: "${ad}" okunamadı ("${ham(ad)}").`);
    // Aynı bilgi raporlarda farklı adla geçebilir; ilk bulunan sütun alınır.
    const sayi = (...adlar: string[]) => {
      const ad = adlar.find((a) => basliklar.includes(a));
      if (!ad) return null;
      const n = raporSayisi(ham(ad));
      if (n === undefined) throw hata(ad);
      return n;
    };
    const tarih = (ad: string) => {
      const t = raporTarihi(ham(ad));
      if (!t) throw hata(ad);
      return t;
    };
    const metin = (ad: string) => String(ham(ad) ?? "").trim();
    const [tutar, oran] = [sayi("Kupon Bilgileri - İndirim Tutarı"), sayi("Kupon Bilgileri - İndirim Oranı")];
    const limit = sayi("Kullanma Limiti", "Tanımlanan Kupon Adedi");
    return [{
      tur,
      baslangic: tarih("Kupon Başlangıç Tarihi"),
      bitis: tarih("Kupon Bitiş Tarihi"),
      kapsam: [metin("Kupon Kapsamı"), metin("Kuponun Tanımlandığı Kitle"), metin("Hedefleme Kriteri")].filter(Boolean).join(" · ") || "Tüm ürünler",
      katman: { tur: tutar ? "tl" : "yuzde", deger: tutar || oran || 0, altLimit: sayi("Kupon Bilgileri - Alt Limit") ?? 0, trendyolPayi: 0, enCok: tutar ? null : sayi("Kupon Bilgileri - Maksimum Kupon Tutarı") || null },
      adet: limit,
      rapor: {
        durum: metin("Kupon Durumu"), limit, kullanilan: sayi("Kullanılan Adet", "Kullanılan Kupon Adedi") ?? 0, toplanan: sayi("Toplanan Adet"),
        harcanan: sayi("Harcanan Bütçe", "Harcanan Kupon Bütçesi") ?? 0, siparis: sayi("Brüt Sipariş Adedi") ?? 0, satis: sayi("Brüt Satış Adedi") ?? 0, ciro: sayi("Brüt Ciro") ?? 0,
        takipci: sayi("Kazanılan Takipçi"), yorum: sayi("Yorum Sayısı"),
      },
    }];
  });
  return { tur, satirlar };
}

/** Raporda kupon numarası yok; kuponu türü, tarihleri, indirimi, kapsamı ve kullanım sınırı tanıtır (yorum kuponunda sınır her yorumda artar). Birebir aynı kuponlar sırayla numaralanır. */
export function raporAnahtarlari(satirlar: RaporSatiri[]): string[] {
  const sayac = new Map<string, number>();
  return satirlar.map((s) => {
    const k = [s.tur, s.baslangic, s.bitis, s.katman.tur, s.katman.deger, s.katman.altLimit, s.kapsam, s.tur === "yorum" ? "" : (s.adet ?? "")].join("|");
    const n = (sayac.get(k) ?? 0) + 1;
    sayac.set(k, n);
    return n > 1 ? `${k}|${n}` : k;
  });
}
