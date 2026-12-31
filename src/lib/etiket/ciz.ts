export type Uretici = { marka: string; uretici: string; adres: string; mail: string; mensei: string; talimat: string };
/** 203 dpi termal yazıcının mm başına nokta sayısı: bir piksel bir noktaya denk gelir. */
export const NOKTA = 8;
const FONT = "Arial, sans-serif";
/** Daha küçük yazı termal baskıda okunmaz (yaklaşık 1,75 mm). */
const EN_KUCUK = 14;
type Satir = { yazi: string; kalin?: boolean };

const ulke = (kod: string) => (kod === "TR" ? "Türkiye" : kod);

/** Metni verilen alana sığan en büyük puntoyla yazar. */
function sigdir(ctx: CanvasRenderingContext2D, satirlar: Satir[], pay: number, enBuyuk: number) {
  const { width, height } = ctx.canvas;
  const en = width - 2 * pay;
  for (let punto = enBuyuk; punto >= EN_KUCUK; punto--) {
    const cizilecek: Satir[] = [];
    for (const { yazi, kalin } of satirlar) {
      ctx.font = `${kalin ? "bold " : ""}${punto}px ${FONT}`;
      let satir = "";
      for (const kelime of yazi.split(/\s+/)) {
        const deneme = satir ? `${satir} ${kelime}` : kelime;
        if (satir && ctx.measureText(deneme).width > en) {
          cizilecek.push({ yazi: satir, kalin });
          satir = kelime;
        } else satir = deneme;
      }
      cizilecek.push({ yazi: satir, kalin });
    }
    const aralik = punto * 1.2;
    const tasan = cizilecek.some((s) => {
      ctx.font = `${s.kalin ? "bold " : ""}${punto}px ${FONT}`;
      return ctx.measureText(s.yazi).width > en;
    });
    if (tasan || cizilecek.length * aralik > height - 2 * pay) continue;
    cizilecek.forEach((s, i) => {
      ctx.font = `${s.kalin ? "bold " : ""}${punto}px ${FONT}`;
      ctx.fillText(s.yazi, pay, pay + i * aralik);
    });
    return true;
  }
  return false;
}

function zemin(c: HTMLCanvasElement, en: number, boy: number) {
  c.width = en;
  c.height = boy;
  const ctx = c.getContext("2d", { willReadFrequently: true })!;
  ctx.fillStyle = "#fff";
  ctx.fillRect(0, 0, en, boy);
  ctx.fillStyle = "#000";
  ctx.textBaseline = "top";
  return ctx;
}

/** Ürün etiketi. Metin sığmazsa false döner. */
export function etiketCiz(c: HTMLCanvasElement, enMm: number, boyMm: number, u: Uretici, urun: { model: string; barkod: string; olcu: string }) {
  const ctx = zemin(c, enMm * NOKTA, boyMm * NOKTA);
  return sigdir(ctx, [
    { yazi: `${u.marka.toLocaleUpperCase("tr-TR")} – KANVAS TABLO`, kalin: true },
    { yazi: `Model: ${urun.model}` },
    { yazi: `Ölçü: ${urun.olcu} cm (yükseklik × en)`, kalin: true },
    { yazi: `Barkod: ${urun.barkod}` },
    { yazi: `Üretici: ${u.uretici}` },
    { yazi: u.adres },
    { yazi: `E-posta: ${u.mail}` },
    { yazi: `Menşei: ${ulke(u.mensei)}` },
    { yazi: u.talimat },
  ], 2 * NOKTA, 46);
}

/** Trendyol'daki "Kullanım Talimatı" alanı için 1200×1800 görsel. */
export function talimatCiz(c: HTMLCanvasElement, u: Uretici) {
  const ctx = zemin(c, 1200, 1800);
  ctx.font = `bold 72px ${FONT}`;
  ctx.fillText("KULLANIM TALİMATI", 100, 120);
  ctx.font = `bold 48px ${FONT}`;
  ctx.fillText("Kanvas Tablo", 100, 220);
  ctx.fillRect(100, 300, 1000, 4);
  ctx.save();
  ctx.translate(0, 260);
  const oldu = sigdir(ctx, [{ yazi: u.talimat }, { yazi: " " }, { yazi: `Üretici: ${u.uretici}`, kalin: true }, { yazi: u.adres }, { yazi: `E-posta: ${u.mail}` }, { yazi: `Menşei: ${ulke(u.mensei)}` }], 100, 48);
  ctx.restore();
  return oldu;
}
