import type { Kutu, Senaryo } from "./senaryo.ts";

/** Instagram akışının en uzun dikey oranı, 4:5. */
export const SAYFA_EN = 1080;
export const SAYFA_BOY = 1350;
/** Instagram bağlantısı daha fazlasına izin veriyor; uzun gönderi sonuna kadar kaydırılmıyor. */
export const EN_COK_SAYFA = 10;
const ONERILEN = 5;

export type Sayfa = { tur: "kapak" } | { tur: "bolum"; no: number } | { tur: "oda"; no: number; son: boolean };
type Alan = { x: number; y: number; en: number; boy: number };

/** Anlatımdan sayfaya uygun bölümler. Masal sırayla okunur; bilgide önce bütün, sonra detaylar. Video etiketi ("yorumlara yazın") olan bölüm atlanır. */
export function bolumOner(s: Senaryo): number[] {
  const aday = s.bolumler.flatMap((b, no) => (no && b.metin.length >= 25 && !/YORUM/.test(b.etiket) ? [no] : []));
  if (s.tur === "masal") return aday.slice(0, ONERILEN + 2);
  const butun = aday.find((n) => !s.bolumler[n].odaklar.length);
  const detay = aday.filter((n) => s.bolumler[n].odaklar.length);
  return [...(butun === undefined ? [] : [butun]), ...detay].slice(0, ONERILEN).sort((a, b) => a - b);
}

/** Kapak, seçilen bölümler, odalar. Son oda mağaza adını taşır; oda yoksa tablonun bütünü kapatır. */
export function sayfalar(bolumler: number[], odaAdedi: number): Sayfa[] {
  const oda = Math.max(1, Math.min(odaAdedi, 3));
  return [
    { tur: "kapak" },
    ...bolumler.slice(0, EN_COK_SAYFA - 1 - oda).map((no) => ({ tur: "bolum" as const, no })),
    ...Array.from({ length: oda }, (_, n) => ({ tur: "oda" as const, no: Math.max(0, odaAdedi - oda) + n, son: n === oda - 1 })),
  ];
}

/** Resimden, verilen orandaki sayfaya alınacak parça: kutuyu payla içine alır, resmin dışına çıkmaz, bulanıklaşacak kadar yaklaşmaz. */
export function parca(r: { en: number; boy: number }, oran: number, [ust, sol, alt, sag]: Kutu): Alan {
  const enGenis = Math.min(r.en, r.boy * oran);
  const istenen = Math.max(((sag - sol) / 1000) * r.en * 1.7, ((alt - ust) / 1000) * r.boy * 1.7 * oran, enGenis * 0.32, SAYFA_EN / 1.3);
  const en = Math.min(enGenis, istenen);
  const boy = en / oran;
  const tut = (orta: number, boyut: number, sinir: number) => Math.min(sinir - boyut, Math.max(0, orta - boyut / 2));
  return { x: tut(((sol + sag) / 2000) * r.en, en, r.en), y: tut(((ust + alt) / 2000) * r.boy, boy, r.boy), en, boy };
}

/** Kutu, kesilmeden bu orandaki bir parçaya sığıyor mu? Sığmıyorsa resmin bütünü gösterilir. */
export const sigar = (r: { en: number; boy: number }, oran: number, [ust, sol, alt, sag]: Kutu) => ((sag - sol) / 1000) * r.en <= Math.min(r.en, r.boy * oran) && ((alt - ust) / 1000) * r.boy <= Math.min(r.boy, r.en / oran) && (alt - ust) * (sag - sol) < 450_000;

/** Birden çok kutuyu içine alan kutu. */
export const cevrele = (k: Kutu[]): Kutu => [Math.min(...k.map((x) => x[0])), Math.min(...k.map((x) => x[1])), Math.max(...k.map((x) => x[2])), Math.max(...k.map((x) => x[3]))];

/** Metni verilen genişliğe sığan en az sayıda satıra böler; son satırda tek kelime kalmasın diye satırları dengeler. */
export function satirla(metin: string, olc: (s: string) => number, enCok: number): string[] {
  let satirlar = bol(metin, olc, enCok);
  for (let en = enCok * 0.96; en > enCok * 0.5; en *= 0.96) {
    const dar = bol(metin, olc, en);
    if (dar.length > satirlar.length || dar.some((s) => olc(s) > enCok)) break;
    satirlar = dar;
  }
  return satirlar;
}

function bol(metin: string, olc: (s: string) => number, enCok: number): string[] {
  return metin.trim().split(/\s+/).reduce<string[]>((s, k) => {
    const yeni = s.length ? `${s.at(-1)} ${k}` : k;
    return s.length && olc(yeni) <= enCok ? s.with(-1, yeni) : [...s, k];
  }, []);
}
