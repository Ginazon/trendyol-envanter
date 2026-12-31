import { dosyaKoku } from "../mockup/yerlesim.ts";

export const GORSEL_SAYISI = 8;

export type LinkSonucu = {
  /** 8 görseli tam olan tasarımlar, linkler görsel sırasında. modelKodu null ise sistemde yok. */
  tam: { kok: string; modelKodu: string | null; gorseller: string[] }[];
  sorunlar: string[];
};

/**
 * Yapıştırılan metindeki linkleri dosya adından (modelkodu_3.jpg) tasarıma ve görsel sırasına yerleştirir (K-29).
 * Eksik veya çelişkili tasarım kaydedilmez, sorun olarak bildirilir.
 */
export function linkleriEslestir(metin: string, modelKodlari: string[]): LinkSonucu {
  const sorunlar: string[] = [];
  const gruplar = new Map<string, Map<number, Set<string>>>();
  // Art arda yapıştırılan linkler arada boşluk olmadan bitişebilir.
  for (const [ham] of metin.replace(/https?:\/\//gi, "\n$&").matchAll(/https?:\/\/[^\s"'<>,;]+/gi)) {
    let url: URL;
    try {
      url = new URL(ham);
    } catch {
      sorunlar.push(`Link okunamadı: ${ham}`);
      continue;
    }
    if (url.protocol !== "https:" || !url.hostname.endsWith(".dsmcdn.com")) {
      sorunlar.push(`Trendyol görsel linki değil: ${ham}`);
      continue;
    }
    const ad = url.pathname.split("/").at(-1)!;
    const parca = /^([a-z0-9-]+)_([1-8])\.(?:jpe?g|png|webp)$/i.exec(ad);
    if (!parca) {
      sorunlar.push(`Dosya adı tanınmadı: ${ad || ham}`);
      continue;
    }
    const kok = parca[1].toLowerCase();
    const sira = Number(parca[2]);
    const grup = gruplar.get(kok) ?? new Map<number, Set<string>>();
    gruplar.set(kok, grup);
    grup.set(sira, (grup.get(sira) ?? new Set()).add(ham));
  }

  const tam: LinkSonucu["tam"] = [];
  for (const [kok, grup] of gruplar) {
    const siralar = Array.from({ length: GORSEL_SAYISI }, (_, i) => i + 1);
    const eksik = siralar.filter((n) => !grup.has(n));
    const cift = siralar.filter((n) => (grup.get(n)?.size ?? 0) > 1);
    const modeller = modelKodlari.filter((m) => dosyaKoku(m) === kok);
    if (eksik.length) sorunlar.push(`${kok}: ${eksik.join(", ")}. görsel eksik`);
    if (cift.length) sorunlar.push(`${kok}: ${cift.join(", ")}. görsel için birden çok farklı link var, yalnızca doğrusunu bırakın`);
    if (modeller.length > 1) sorunlar.push(`${kok}: birden çok tasarıma uyuyor (${modeller.join(", ")})`);
    if (eksik.length || cift.length || modeller.length > 1) continue;
    tam.push({ kok, modelKodu: modeller[0] ?? null, gorseller: siralar.map((n) => [...grup.get(n)!][0]) });
  }
  return { tam, sorunlar };
}

/** Görsel kutularındaki ilk sorun: bozuk ya da iki kez yazılmış link. Boş kutu sorun değildir. */
export function gorselSorunu(gorseller: string[]): string | null {
  const hatali = gorseller.flatMap((g, i) => (g && (!g.startsWith("https://") || /\s/.test(g) || !URL.canParse(g)) ? [i + 1] : []));
  if (hatali.length) return `Tek bir https:// linki olmalı: görsel ${hatali.join(", ")}`;
  const ayni = gorseller.flatMap((g, i) => (g && gorseller.indexOf(g) !== i ? [`${gorseller.indexOf(g) + 1} ve ${i + 1}`] : []));
  return ayni.length ? `Aynı link iki kez yazılmış: görsel ${ayni.join(", ")}` : null;
}
