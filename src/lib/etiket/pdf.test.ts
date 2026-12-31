import assert from "node:assert/strict";
import { test } from "node:test";
import { etiketPdf, siyahBeyaz } from "./pdf.ts";

test("siyah beyaz dönüşümü satırları tam bayta yuvarlar", () => {
  const piksel = (beyaz: boolean) => (beyaz ? [255, 255, 255, 255] : [0, 0, 0, 255]);
  const data = [true, false, true, true, true, true, true, true, false, ...Array(9).fill(true)].flatMap(piksel);
  assert.deepEqual([...siyahBeyaz({ data, width: 9, height: 2 })], [0b10111111, 0, 0xff, 0x80]);
});

test("PDF'te sayfa sayısı, ölçü ve nesne konumları doğru", () => {
  const sayfa = { enMm: 100, boyMm: 60, en: 16, boy: 1, bitler: new Uint8Array([0xf0, 0x0f]) };
  const metin = Buffer.from(etiketPdf([{ ...sayfa, adet: 2 }, { ...sayfa, adet: 1 }])).toString("latin1");
  assert.equal(metin.match(/\/Type\/Page\//g)?.length, 3);
  assert.equal(metin.match(/\/Subtype\/Image/g)?.length, 2);
  assert.match(metin, /\/Count 3\//);
  assert.match(metin, /MediaBox\[0 0 283\.465 170\.079\]/);
  const xref = Number(/startxref\n(\d+)/.exec(metin)![1]);
  const konumlar = [...metin.slice(xref).matchAll(/^(\d{10}) 00000 n/gm)].map((m) => Number(m[1]));
  konumlar.forEach((k, i) => assert.ok(metin.startsWith(`${i + 1} 0 obj`, k)));
});
