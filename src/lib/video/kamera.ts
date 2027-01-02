import type { Bolum, Kutu, Tarz, Zaman } from "./senaryo.ts";

export const EN = 1080;
export const BOY = 1920;
/** Kameranın gördüğü alan: merkez ve genişlik, resmin pikseli cinsinden. Yükseklik hep 16:9 oranındadır. */
export type Gorunum = { x: number; y: number; en: number };
type Boyut = { en: number; boy: number };
const ORAN = BOY / EN;

export const yumusak = (x: number) => {
  const k = Math.min(1, Math.max(0, x));
  return k * k * (3 - 2 * k);
};

/** Yakınlaşma oranı sabit hızda değişsin diye genişlik üstel geçer. */
export const gecis = (a: Gorunum, b: Gorunum, x: number): Gorunum => ({ x: a.x + (b.x - a.x) * x, y: a.y + (b.y - a.y) * x, en: a.en * (b.en / a.en) ** x });

/** Ekranı boşluksuz dolduran en geniş görünüm. */
const kaplayan = (r: Boyut) => Math.min(r.en, r.boy / ORAN);

/** Resmin bütünü. Dikeye yakın resim ekranı kaplar; yatay ve kare resim, çevresinde bulanık zeminle tam görünür. */
export function butun(r: Boyut): Gorunum {
  return { x: r.en / 2, y: r.boy / 2, en: r.en / r.boy <= 0.65 ? kaplayan(r) : r.en };
}

/** Kutuyu, çevresinde pay bırakarak ekrana alan görünüm. Çok küçük kutuda resim bulanıklaşacak kadar yaklaşmaz. */
export function odakla(r: Boyut, [ust, sol, alt, sag]: Kutu): Gorunum {
  const en = ((sag - sol) / 1000) * r.en;
  const boy = ((alt - ust) / 1000) * r.boy;
  const enYakin = Math.min(kaplayan(r), Math.max(kaplayan(r) * 0.34, EN / 1.3));
  return { x: ((sol + sag) / 2000) * r.en, y: ((ust + alt) / 2000) * r.boy, en: Math.min(kaplayan(r), Math.max(enYakin, en * 1.9, (boy * 1.9) / ORAN)) };
}

/** Görünümü resmin içinde tutar. Resim ekrandan kısaysa altyazıya yer kalsın diye ortanın biraz üstüne konur. */
export function sinirla(r: Boyut, g: Gorunum): Gorunum {
  const boy = g.en * ORAN;
  return {
    en: g.en,
    x: g.en >= r.en ? r.en / 2 : Math.min(r.en - g.en / 2, Math.max(g.en / 2, g.x)),
    y: boy >= r.boy ? r.boy / 2 + (boy - r.boy) * 0.16 : Math.min(r.boy - boy / 2, Math.max(boy / 2, g.y)),
  };
}

const yaklas = (g: Gorunum, k: number): Gorunum => ({ ...g, en: g.en * k });

/** Resmin çoğunu kaplayan kutu, bütün resim demektir. */
const genis = ([ust, sol, alt, sag]: Kutu) => (alt - ust) * (sag - sol) > 450_000;

/** Bölümün durakları. İlk bölüm hızlı bir hareketle başlar: merakta detaydan bütüne, hikâyede bütünden detaya. */
export function duraklar(r: Boyut, b: Bolum, no: number, tarz: Tarz): Gorunum[] {
  const odak = b.odaklar.filter((o) => !genis(o.kutu)).map((o) => odakla(r, o.kutu));
  if (no === 0) {
    const ilk = odak[0] ?? { ...butun(r), en: kaplayan(r) * 0.5 };
    return tarz === "merak" ? [ilk, butun(r), yaklas(butun(r), 0.96)] : [butun(r), ilk, yaklas(ilk, 0.9)];
  }
  if (!odak.length) {
    // Art arda gelen genel bakışlar birbirine benzemesin: yaklaş, resmin üzerinde gez, uzaklaş.
    const yakin = { ...butun(r), en: kaplayan(r) * 0.72 };
    const gez = r.en > r.boy * 0.65 ? [{ ...yakin, x: 0 }, { ...yakin, x: r.en }] : [{ ...yakin, y: r.boy }, { ...yakin, y: 0 }];
    return [[yaklas(butun(r), 0.82), butun(r)], [butun(r), yaklas(butun(r), 0.82)], gez.map((g) => sinirla(r, g))][no % 3];
  }
  return odak.length === 1 ? [odak[0], yaklas(odak[0], 0.9)] : odak;
}

/** Duraklar arasında t anındaki görünüm. */
export function kamera(d: Gorunum[], z: Zaman, t: number, hareket: "ilk" | "suzul" | "atla"): Gorunum {
  const sure = z.cikis - z.giris;
  const g = Math.max(0, t - z.giris);
  if (hareket === "ilk") return g < 1.1 ? gecis(d[0], d[1], yumusak(g / 1.1)) : gecis(d[1], d[2], Math.min(1, (g - 1.1) / Math.max(0.1, sure - 1.1)));
  if (hareket === "suzul") {
    const x = Math.min(1, g / sure);
    return gecis(d[0], d[1], (x + yumusak(x)) / 2);
  }
  // Birden çok detayda her durakta eşit süre beklenir, aralarda hızlı geçilir.
  const pay = sure / d.length;
  const j = Math.min(d.length - 1, Math.floor(g / pay));
  const kalan = g - j * pay;
  return j === 0 ? d[0] : gecis(d[j - 1], d[j], yumusak(kalan / Math.min(0.8, pay * 0.5)));
}

export const GECIS = 0.75;
/** İşaretli n. odağın halkasının çizilmeye başladığı an. */
export const halkaAni = (z: Zaman, n: number, adet: number) => z.giris + (n * (z.cikis - z.giris)) / adet + (n ? 0.45 : 0.7);
