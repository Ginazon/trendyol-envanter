import { DUZ, KALIN, karton, type Resim, SARI, yazi } from "./ciz.ts";
import { cevrele, parca, sigar, type Sayfa, SAYFA_BOY as BOY, SAYFA_EN as EN, satirla } from "./kolaj.ts";
import { type Kutu, type Senaryo, type Tarz, TARZLAR } from "./senaryo.ts";

type Girdi = { resim: Resim; odalar: ImageBitmap[]; senaryo: Senaryo; tarz: Tarz; marka: string };
const SATIR = 64;

/** Kaydırmalı gönderinin tek sayfası. */
export function sayfaCiz(c: CanvasRenderingContext2D, s: Sayfa, { resim, odalar, senaryo, tarz, marka }: Girdi) {
  const r = { en: resim.tam.width, boy: resim.tam.height };
  const renk = TARZLAR[tarz].renk;
  c.imageSmoothingQuality = "high";

  /** Resmin bir parçası verilen yüksekliği doldurur; kutu yoksa resmin bütünü bulanık zeminde görünür. */
  function eser(boy: number, kutular: Parameters<typeof cevrele>[0]) {
    if (!kutular.length || !sigar(r, EN / boy, cevrele(kutular))) {
      const z = resim.zemin;
      const k = Math.max(EN / z.width, boy / z.height);
      c.drawImage(z, (z.width - EN / k) / 2, (z.height - boy / k) / 2, EN / k, boy / k, 0, 0, EN, boy);
      const o = Math.min((EN - 80) / r.en, (boy - 80) / r.boy);
      c.save();
      c.shadowColor = "rgba(0,0,0,.5)";
      c.shadowBlur = 40;
      c.shadowOffsetY = 14;
      c.drawImage(o < 0.5 ? resim.yari : resim.tam, (EN - r.en * o) / 2, (boy - r.boy * o) / 2, r.en * o, r.boy * o);
      c.restore();
      return null;
    }
    const p = parca(r, EN / boy, cevrele(kutular));
    const g = p.en / EN > 2 ? resim.yari : resim.tam;
    const k = g.width / r.en;
    c.drawImage(g, p.x * k, p.y * k, p.en * k, p.boy * k, 0, 0, EN, boy);
    return p;
  }

  if (s.tur === "kapak") {
    // Yüz gibi bir ayrıntı kartonun üstünde kalsın diye kutu aşağı doğru genişletilir. Açılışın kutusu bütün resimse sığan ilk detay alınır.
    const kapak = senaryo.bolumler.flatMap((b) => b.odaklar.map(({ kutu: [ust, sol, alt, sag] }): Kutu => [ust, sol, Math.min(1000, alt + (alt - ust) * 0.9), sag])).find((k) => sigar(r, EN / BOY, k));
    eser(BOY, kapak ? [kapak] : []);
    c.save();
    c.translate(EN / 2, 1010);
    c.rotate(-0.045);
    karton(c, 930, 410, renk);
    yazi(c, senaryo.kanca[0], "900", KALIN, 76, 30, -120, "#fff", 770);
    yazi(c, senaryo.kanca[1], "900", KALIN, 104, 30, -8, SARI, 780);
    yazi(c, senaryo.kanca[2], "700", DUZ, 50, 30, 112, "#fff", 770);
    c.restore();
    c.fillStyle = "rgba(20,17,15,.78)";
    c.beginPath();
    c.roundRect(EN - 300, BOY - 106, 260, 70, 35);
    c.fill();
    yazi(c, "Kaydırın →", "700", DUZ, 38, EN - 170, BOY - 73, "#fff", 230);
    return;
  }

  if (s.tur === "bolum") {
    const b = senaryo.bolumler[s.no];
    c.font = `700 50px ${DUZ}`;
    const satirlar = satirla(b.metin, (x) => c.measureText(x).width, EN - 130);
    const panel = satirlar.length * SATIR + 96;
    const boy = BOY - panel;
    const p = eser(boy, b.odaklar.map((o) => o.kutu));
    if (p) {
      const k = EN / p.en;
      c.save();
      c.beginPath();
      c.rect(0, 0, EN, boy);
      c.clip();
      c.lineWidth = 10;
      c.strokeStyle = SARI;
      c.shadowColor = "rgba(0,0,0,.6)";
      c.shadowBlur = 14;
      for (const { kutu: [ust, sol, alt, sag], isaretli } of b.odaklar) {
        if (!isaretli) continue;
        c.beginPath();
        c.arc((((sol + sag) / 2000) * r.en - p.x) * k, (((ust + alt) / 2000) * r.boy - p.y) * k, (Math.max(((sag - sol) / 1000) * r.en, ((alt - ust) / 1000) * r.boy) / 2) * 1.15 * k, 0, Math.PI * 2);
        c.stroke();
      }
      c.restore();
    }
    c.fillStyle = "#1c1917";
    c.fillRect(0, boy, EN, panel);
    c.fillStyle = renk;
    c.fillRect(0, boy, EN, 10);
    satirlar.forEach((x, n) => yazi(c, x, "700", DUZ, 50, EN / 2, boy + 56 + SATIR * (n + 0.5), "#fff", EN - 100));
    if (b.etiket) {
      c.save();
      c.font = `900 56px ${KALIN}`;
      const en = Math.min(900, c.measureText(b.etiket).width + 160);
      c.translate(60 + en / 2, 110);
      c.rotate(-0.035);
      karton(c, en, 110, renk);
      yazi(c, b.etiket, "900", KALIN, 56, 26, -4, "#fff", en - 140);
      c.restore();
    }
    return;
  }

  const g = odalar[s.no];
  if (g) {
    const k = Math.max(EN / g.width, BOY / g.height);
    // Tablo odanın üst yarısındadır; taşan yükseklik çoğunlukla alttan kesilir.
    c.drawImage(g, (EN - g.width * k) / 2, (BOY - g.height * k) * 0.1, g.width * k, g.height * k);
  } else eser(BOY, []);
  if (s.son) {
    c.save();
    c.translate(EN / 2, BOY - 190);
    karton(c, 800, 250, renk);
    yazi(c, marka, "900", KALIN, 92, 26, -42, "#fff", 640);
    yazi(c, "Link profilimizde", "700", DUZ, 54, 26, 58, SARI, 640);
    c.restore();
  } else if (s.no === 0 && senaryo.odaMetni) {
    c.font = `700 48px ${DUZ}`;
    const satirlar = satirla(senaryo.odaMetni, (x) => c.measureText(x).width, EN - 200);
    const boy = satirlar.length * 62 + 44;
    c.fillStyle = "rgba(20,17,15,.78)";
    c.beginPath();
    c.roundRect(60, BOY - 70 - boy, EN - 120, boy, 22);
    c.fill();
    satirlar.forEach((x, n) => yazi(c, x, "700", DUZ, 48, EN / 2, BOY - 70 - boy + 22 + 62 * (n + 0.5), "#fff", EN - 160));
  }
}
