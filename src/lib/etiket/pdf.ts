import { strToU8, zlibSync } from "fflate";

/** Siyah beyaz sayfa: her satır tam bayta yuvarlanır, 1 = beyaz (PDF DeviceGray). */
export type Sayfa = { enMm: number; boyMm: number; en: number; boy: number; bitler: Uint8Array; adet: number };

/** RGBA görüntüyü termal yazıcı için tek renge indirir. */
export function siyahBeyaz({ data, width, height }: { data: ArrayLike<number>; width: number; height: number }): Uint8Array {
  const satir = Math.ceil(width / 8);
  const bitler = new Uint8Array(satir * height);
  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      const i = (y * width + x) * 4;
      if (data[i] + data[i + 1] + data[i + 2] >= 384) bitler[y * satir + (x >> 3)] |= 0x80 >> (x & 7);
    }
  }
  return bitler;
}

/** Her etiketi gerçek ölçüsünde ayrı sayfaya koyan PDF; aynı etiketin kopyaları görüntüyü paylaşır. */
export function etiketPdf(sayfalar: Sayfa[]): Uint8Array {
  const parcalar: Uint8Array[] = [];
  const konumlar: number[] = [];
  let boyut = 0;
  const yaz = (p: string | Uint8Array) => {
    const b = typeof p === "string" ? strToU8(p, true) : p;
    parcalar.push(b);
    boyut += b.length;
  };
  const nesne = (no: number, govde: string, akis?: Uint8Array) => {
    konumlar[no] = boyut;
    yaz(`${no} 0 obj\n${akis ? govde.replace(">>", `/Length ${akis.length}>>`) : govde}\n`);
    if (akis) {
      yaz("stream\n");
      yaz(akis);
      yaz("\nendstream\n");
    }
    yaz("endobj\n");
  };
  const pt = (mm: number) => ((mm * 72) / 25.4).toFixed(3);

  yaz("%PDF-1.4\n%\u00e2\u00e3\u00cf\u00d3\n");
  nesne(1, "<</Type/Catalog/Pages 2 0 R>>");
  let no = 3;
  const kidler: number[] = [];
  for (const s of sayfalar) {
    const [resim, icerik] = [no++, no++];
    nesne(resim, `<</Type/XObject/Subtype/Image/Width ${s.en}/Height ${s.boy}/ColorSpace/DeviceGray/BitsPerComponent 1/Filter/FlateDecode>>`, zlibSync(s.bitler));
    nesne(icerik, "<<>>", strToU8(`q ${pt(s.enMm)} 0 0 ${pt(s.boyMm)} 0 0 cm /E Do Q`));
    for (let i = 0; i < s.adet; i++) {
      nesne(no, `<</Type/Page/Parent 2 0 R/MediaBox[0 0 ${pt(s.enMm)} ${pt(s.boyMm)}]/Resources<</XObject<</E ${resim} 0 R>>>>/Contents ${icerik} 0 R>>`);
      kidler.push(no++);
    }
  }
  nesne(2, `<</Type/Pages/Count ${kidler.length}/Kids[${kidler.map((k) => `${k} 0 R`).join(" ")}]>>`);
  const tablo = boyut;
  yaz(`xref\n0 ${no}\n0000000000 65535 f \n${konumlar.slice(1).map((k) => `${String(k).padStart(10, "0")} 00000 n \n`).join("")}trailer\n<</Size ${no}/Root 1 0 R>>\nstartxref\n${tablo}\n%%EOF\n`);

  const sonuc = new Uint8Array(boyut);
  let i = 0;
  for (const p of parcalar) {
    sonuc.set(p, i);
    i += p.length;
  }
  return sonuc;
}
