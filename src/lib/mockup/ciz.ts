import { kanepeyiBul } from "./kanepe";
import { aydinlikTablosu, BOY, type Dikdortgen, EN, KANEPE_CM, kirp, type Olcu, rehberHucresi } from "./yerlesim";

const ZEMIN = "#f5f4ef";
const YAZI = "#292524";
const FONT = '"Segoe UI", system-ui, Arial, sans-serif';

export type Gorsel = ImageBitmap | HTMLCanvasElement;

function tuval() {
  const c = document.createElement("canvas");
  c.width = EN;
  c.height = BOY;
  const ctx = c.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.fillStyle = ZEMIN;
  ctx.fillRect(0, 0, EN, BOY);
  return { c, ctx };
}

/** Görselin ortasından hedefin oranında parça alıp çizer; desen esnetilmez. */
function kapla(ctx: CanvasRenderingContext2D, g: Gorsel, d: Dikdortgen) {
  const k = kirp(g.width, g.height, d.en / d.boy);
  ctx.drawImage(g, k.x, k.y, k.en, k.boy, d.x, d.y, d.en, d.boy);
}

/** Gölgesiyle duvardaki tablo. Desen verildiği renkte çizilir. */
function tabloCiz(ctx: CanvasRenderingContext2D, desen: Gorsel, d: Dikdortgen, cmPiksel: number) {
  ctx.save();
  ctx.fillStyle = "#57534e";
  ctx.shadowColor = "rgba(0,0,0,0.38)";
  ctx.shadowBlur = 5 * cmPiksel;
  ctx.shadowOffsetX = 1 * cmPiksel;
  ctx.shadowOffsetY = 2.2 * cmPiksel;
  ctx.fillRect(d.x, d.y, d.en, d.boy);
  // Duvara değen kenarda dar ve koyu ikinci gölge.
  ctx.shadowBlur = 1.2 * cmPiksel;
  ctx.shadowOffsetX = 0.3 * cmPiksel;
  ctx.shadowOffsetY = 0.7 * cmPiksel;
  ctx.fillRect(d.x, d.y, d.en, d.boy);
  ctx.restore();
  kapla(ctx, desen, d);
}

/** Çizilmiş deseni aydınlatır. Büyük resim belleği doldurmasın diye şerit şerit işlenir. */
export function aydinlat(ctx: CanvasRenderingContext2D, aydinlik: number) {
  if (!aydinlik) return;
  const tablo = aydinlikTablosu(aydinlik);
  const { width, height } = ctx.canvas;
  for (let y = 0; y < height; y += 512) {
    const parca = ctx.getImageData(0, y, width, Math.min(512, height - y));
    const v = parca.data;
    for (let i = 0; i < v.length; i += 4) {
      v[i] = tablo[v[i]];
      v[i + 1] = tablo[v[i + 1]];
      v[i + 2] = tablo[v[i + 2]];
    }
    ctx.putImageData(parca, 0, y);
  }
}

/** 220 cm'lik kanepenin üstünde bütün ölçüler, gerçek ölçekte. Kanepe bulunamazsa null. */
export function olcuGorseli(oda: ImageBitmap, desen: Gorsel, olculer: Olcu[]) {
  const olcum = document.createElement("canvas");
  olcum.width = oda.width;
  olcum.height = oda.height;
  const o = olcum.getContext("2d")!;
  o.drawImage(oda, 0, 0);
  const kanepe = kanepeyiBul(o.getImageData(0, 0, oda.width, oda.height));
  if (!kanepe) return null;

  const { c, ctx } = tuval();
  ctx.fillStyle = YAZI;
  ctx.textAlign = "center";
  ctx.font = `700 72px ${FONT}`;
  ctx.fillText("ÖLÇÜ REHBERİ", EN / 2, 104);
  ctx.fillStyle = "#d6c9b0";
  ctx.fillRect(EN / 2 - 260, 130, 520, 3);

  const enYuksek = Math.max(...olculer.map((x) => x.yukseklik));
  olculer.forEach((olcu, i) => {
    const hucre = { x: i % 2 ? 612 : 90, y: 164 + Math.floor(i / 2) * 390, en: 498, boy: 332 };
    const yer = rehberHucresi(oda, kanepe, hucre, olcu, enYuksek);
    ctx.save();
    ctx.beginPath();
    ctx.rect(hucre.x, hucre.y, hucre.en, hucre.boy);
    ctx.clip();
    // Duvar kısa kaldıysa odanın en üst şeridi yukarı uzatılır.
    if (yer.oda.y > hucre.y) ctx.drawImage(oda, 0, 0, oda.width, 4, hucre.x, hucre.y, hucre.en, yer.oda.y - hucre.y + 1);
    ctx.drawImage(oda, yer.oda.x, yer.oda.y, yer.oda.en, yer.oda.boy);
    tabloCiz(ctx, desen, yer.tablo, yer.cm);
    ctx.restore();
    ctx.fillStyle = YAZI;
    ctx.font = `400 31px ${FONT}`;
    ctx.fillText(`${olcu.yukseklik}×${olcu.en} cm`, hucre.x + hucre.en / 2, hucre.y + hucre.boy + 38);
  });
  ctx.font = `400 28px ${FONT}`;
  ctx.fillText(`Ölçüler: yükseklik × en. Kanepe genişliği ${KANEPE_CM} cm.`, EN / 2, BOY - 34);
  return c;
}

export const jpg = (c: HTMLCanvasElement, kalite = 0.92) =>
  new Promise<Blob>((tamam, hata) => c.toBlob((b) => (b ? tamam(b) : hata(new Error("Görsel oluşturulamadı"))), "image/jpeg", kalite));

export async function urldenGorsel(url: string) {
  const yanit = await fetch(url);
  if (!yanit.ok) throw new Error("Oda görseli indirilemedi");
  return createImageBitmap(await yanit.blob());
}

/** Gemini'ye gönderilecek boyut: ayrıntıyı korur, sunucu sınırının altında kalır. */
export function kucult(g: HTMLCanvasElement, uzunKenar = 2048) {
  const k = Math.min(1, uzunKenar / Math.max(g.width, g.height));
  const c = document.createElement("canvas");
  c.width = Math.round(g.width * k);
  c.height = Math.round(g.height * k);
  const ctx = c.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(g, 0, 0, c.width, c.height);
  return jpg(c);
}
