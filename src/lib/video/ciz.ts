import { BOY, butun, duraklar, EN, GECIS, gecis, type Gorunum, halkaAni, kamera, sinirla, yumusak } from "./kamera.ts";
import { altyazi, altyaziBol, type Senaryo, type Tarz, TARZLAR, zamanla } from "./senaryo.ts";

export const SARI = "#ffd23f";
export const KALIN = '"Segoe UI Black", "Arial Black", sans-serif';
export const DUZ = '"Segoe UI", Arial, sans-serif';
export type Resim = { tam: ImageBitmap; /** Uzaktan bakışta titremesin diye küçültülmüş kopya. */ yari: ImageBitmap; zemin: HTMLCanvasElement };

/** Çok büyük dosya bellekte küçültülür; 1080 piksellik videoda fark etmez. */
export async function resimAc(dosya: Blob): Promise<Resim> {
  const ham = await createImageBitmap(dosya);
  const k = Math.min(1, 6000 / Math.max(ham.width, ham.height));
  const tam = k < 1 ? await createImageBitmap(ham, { resizeWidth: Math.round(ham.width * k), resizeQuality: "high" }) : ham;
  if (tam !== ham) ham.close();
  const yari = await createImageBitmap(tam, { resizeWidth: Math.max(1, Math.round(tam.width / 2)), resizeQuality: "high" });
  const zemin = document.createElement("canvas");
  zemin.width = EN / 4;
  zemin.height = BOY / 4;
  const c = zemin.getContext("2d")!;
  const o = Math.max(zemin.width / yari.width, zemin.height / yari.height) * 1.15;
  c.filter = "blur(14px) brightness(.55)";
  c.drawImage(yari, (zemin.width - yari.width * o) / 2, (zemin.height - yari.height * o) / 2, yari.width * o, yari.height * o);
  return { tam, yari, zemin };
}

/** Hafif taşarak açılan büyüme. */
function belir(t: number, bas: number, sure = 0.35) {
  const x = (t - bas) / sure;
  return x <= 0 ? 0 : x >= 1 ? 1 : 1 + 2.2 * (x - 1) ** 3 + 1.2 * (x - 1) ** 2;
}

export function yazi(c: CanvasRenderingContext2D, metin: string, kalinlik: string, aile: string, boyut: number, x: number, y: number, renk: string, enCok: number) {
  c.font = `${kalinlik} ${boyut}px ${aile}`;
  const en = c.measureText(metin).width;
  if (en > enCok) c.font = `${kalinlik} ${Math.floor((boyut * enCok) / en)}px ${aile}`;
  c.fillStyle = renk;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.fillText(metin, x, y);
  return Math.min(en, enCok);
}

/** Fiyat etiketi biçiminde karton. */
export function karton(c: CanvasRenderingContext2D, en: number, boy: number, renk: string) {
  const [x, y, kose] = [-en / 2, -boy / 2, Math.min(64, boy / 2 - 8)];
  c.save();
  c.shadowColor = "rgba(0,0,0,.45)";
  c.shadowBlur = 34;
  c.shadowOffsetY = 12;
  c.beginPath();
  c.moveTo(x + kose, y);
  c.arcTo(x + en, y, x + en, y + boy, 14);
  c.arcTo(x + en, y + boy, x, y + boy, 14);
  c.lineTo(x + kose, y + boy);
  c.lineTo(x, y + boy - kose);
  c.lineTo(x, y + kose);
  c.closePath();
  c.moveTo(x + 62, 0);
  c.arc(x + 46, 0, 16, 0, Math.PI * 2, true);
  c.fillStyle = renk;
  c.fill("evenodd");
  c.restore();
}

export type Sahne = { toplam: number; zamanlar: ReturnType<typeof zamanla>; ciz: (c: CanvasRenderingContext2D, t: number) => void };

/** Videonun her anını çizen işlev; önizleme ve dışa aktarma aynısını kullanır. Son iki cümle odalarda okunur. */
export function sahneKur({ resim, odalar, senaryo, sureler, tarz, marka }: { resim: Resim; odalar: ImageBitmap[]; senaryo: Senaryo; sureler: number[]; tarz: Tarz; marka: string }): Sahne {
  const zamanlar = zamanla(sureler);
  const z = zamanlar.bolumler;
  const r = { en: resim.tam.width, boy: resim.tam.height };
  const renk = TARZLAR[tarz].renk;
  const eserAdet = senaryo.bolumler.length;
  const satirlar = [...senaryo.bolumler.map((b) => b.metin), senaryo.odaMetni, senaryo.kapanis].map((m) => altyaziBol(m));
  const yol = senaryo.bolumler.map((b, i) => duraklar(r, b, i, tarz));
  const igneler = tarz === "merak" ? senaryo.bolumler.flatMap((b, i) => (i && /^\d+\. DETAY$/.test(b.etiket) && b.odaklar[0] && b.etiket !== senaryo.bolumler[i - 1].etiket ? [{ no: parseInt(b.etiket), kutu: b.odaklar[0].kutu }] : [])) : [];

  const gorunum = (i: number, t: number) => kamera(yol[i], z[i], t, i === 0 ? "ilk" : yol[i].length > 2 || (yol[i].length > 1 && senaryo.bolumler[i].odaklar.length > 1) ? "atla" : "suzul");
  const konum = (i: number, t: number) => {
    const g = gorunum(i, t);
    const gecen = t - z[i].giris;
    return sinirla(r, i && gecen < GECIS ? gecis(gorunum(i - 1, z[i].giris - 1e-4), g, yumusak(gecen / GECIS)) : g);
  };

  function eser(c: CanvasRenderingContext2D, g: Gorunum) {
    const olcek = EN / g.en;
    const boy = (g.en * BOY) / EN;
    if (boy > r.boy + 1) c.drawImage(resim.zemin, 0, 0, EN, BOY);
    const b = olcek < 0.55 ? resim.yari : resim.tam;
    const k = b.width / r.en;
    // Kaynak resmin dışına taşmaz; taşan kısım zemindir.
    const ust = Math.max(0, g.y - boy / 2);
    const alt = Math.min(r.boy, g.y + boy / 2);
    c.drawImage(b, (g.x - g.en / 2) * k, ust * k, g.en * k, (alt - ust) * k, 0, (ust - g.y + boy / 2) * olcek, EN, (alt - ust) * olcek);
  }
  const ekranda = (g: Gorunum, [ust, sol, alt, sag]: readonly number[]) => {
    const o = EN / g.en;
    return { x: (((sol + sag) / 2000) * r.en - g.x) * o + EN / 2, y: (((ust + alt) / 2000) * r.boy - g.y) * o + BOY / 2, yaricap: (Math.max(((sag - sol) / 1000) * r.en, ((alt - ust) / 1000) * r.boy) / 2) * 1.15 * o };
  };

  function oda(c: CanvasRenderingContext2D, g: ImageBitmap, x: number, gorunurluk: number) {
    c.save();
    c.globalAlpha = gorunurluk;
    const o = Math.max(EN / g.width, BOY / g.height) * (1.02 + 0.07 * x);
    c.drawImage(g, (EN - g.width * o) / 2, (BOY - g.height * o) / 2, g.width * o, g.height * o);
    c.restore();
  }

  function ciz(c: CanvasRenderingContext2D, t: number) {
    let i = z.length - 1;
    while (i && t < z[i].giris) i--;
    c.globalAlpha = 1;
    c.imageSmoothingQuality = "high";
    const bolum = senaryo.bolumler[i];
    let g: Gorunum | null = null;
    if (bolum || !odalar.length) {
      g = bolum ? konum(i, t) : sinirla(r, butun(r));
      eser(c, g);
    } else {
      // Odaların son görseli kapanışta durur, öncekiler oda cümlesine paylaştırılır.
      const ilk = z[eserAdet].giris;
      const onceki = odalar.slice(0, -1);
      const pay = (z[eserAdet].cikis - ilk) / Math.max(1, onceki.length);
      const anlar = onceki.length ? [...onceki.map((_, n) => ilk + n * pay), z[eserAdet + 1].giris] : [ilk];
      if (t < ilk + 0.7) eser(c, konum(eserAdet - 1, ilk - 1e-3));
      anlar.forEach((a, n) => t >= a && t < (anlar[n + 1] ?? Infinity) + 0.7 && oda(c, odalar[n], Math.min(1, (t - a) / 6), yumusak((t - a) / 0.6)));
    }
    const golge = c.createLinearGradient(0, BOY * 0.55, 0, BOY);
    golge.addColorStop(0, "rgba(0,0,0,0)");
    golge.addColorStop(1, "rgba(0,0,0,.45)");
    c.fillStyle = golge;
    c.fillRect(0, BOY * 0.55, EN, BOY * 0.45);

    if (g && bolum) {
      const gg = g;
      bolum.odaklar.forEach((o, n) => {
        const oran = i && o.isaretli ? yumusak((t - halkaAni(z[i], n, bolum.odaklar.length)) / 0.45) : 0;
        if (!oran) return;
        const { x, y, yaricap } = ekranda(gg, o.kutu);
        c.save();
        c.lineWidth = 11;
        c.strokeStyle = SARI;
        c.shadowColor = "rgba(0,0,0,.6)";
        c.shadowBlur = 14;
        c.beginPath();
        c.arc(x, y, yaricap, -Math.PI / 2, -Math.PI / 2 + Math.PI * 2 * oran);
        c.stroke();
        c.restore();
      });
    }

    if (i === 0) {
      const gg = g!;
      igneler.forEach((n, sira) => {
        const o = belir(t, 1.15 + sira * 0.28);
        const { x, y } = ekranda(gg, n.kutu);
        if (!o) return;
        c.save();
        c.translate(Math.min(EN - 70, Math.max(70, x)), Math.min(930, Math.max(140, y)));
        c.scale(o, o);
        c.fillStyle = SARI;
        c.strokeStyle = "#fff";
        c.lineWidth = 7;
        c.beginPath();
        c.arc(0, 0, 54, 0, Math.PI * 2);
        c.fill();
        c.stroke();
        yazi(c, String(n.no), "900", KALIN, 62, 0, -3, "#1c1917", 90);
        c.restore();
      });
      c.save();
      c.translate(EN / 2, 1215);
      c.rotate(-0.05 + 0.012 * Math.sin(t * 5) * Math.exp(-t));
      const b = 1 + 0.06 * Math.exp(-t * 5);
      c.scale(b, b);
      karton(c, 910, 410, renk);
      yazi(c, senaryo.kanca[0], "900", KALIN, 76, 30, -120, "#fff", 760);
      yazi(c, senaryo.kanca[1], "900", KALIN, 104, 30, -8, SARI, 770);
      yazi(c, senaryo.kanca[2], "700", DUZ, 50, 30, 112, "#fff", 760);
      c.restore();
    } else if (bolum?.etiket) {
      const o = senaryo.bolumler[i - 1].etiket === bolum.etiket ? 1 : belir(t, z[i].giris + 0.35);
      if (o) {
        c.save();
        c.font = `900 66px ${KALIN}`;
        const en = Math.min(980, c.measureText(bolum.etiket).width + 170);
        c.translate(EN / 2, 290);
        c.rotate(-0.035);
        c.scale(o, o);
        karton(c, en, 124, renk);
        yazi(c, bolum.etiket, "900", KALIN, 66, 26, -4, "#fff", en - 150);
        c.restore();
      }
    }

    const kapanis = i === z.length - 1;
    const satir = i ? altyazi(satirlar[i], z[i], t) : null;
    if (satir) {
      c.font = `700 58px ${DUZ}`;
      const en = Math.min(960, c.measureText(satir).width) + 64;
      const y = kapanis ? 1480 : 1352;
      c.fillStyle = "rgba(20,17,15,.78)";
      c.beginPath();
      c.roundRect((EN - en) / 2, y, en, 104, 22);
      c.fill();
      yazi(c, satir, "700", DUZ, 58, EN / 2, y + 50, "#fff", 960);
    }
    const o = kapanis ? belir(t, z[i].giris + 0.5, 0.45) : 0;
    if (o) {
      c.save();
      c.translate(EN / 2, 1290);
      c.scale(o, o);
      karton(c, 800, 260, renk);
      yazi(c, marka, "900", KALIN, 92, 26, -42, "#fff", 640);
      yazi(c, "Link profilimizde", "700", DUZ, 54, 26, 58, SARI, 640);
      c.restore();
    }
  }
  return { toplam: zamanlar.toplam, zamanlar, ciz };
}
