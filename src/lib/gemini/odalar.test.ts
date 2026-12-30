import assert from "node:assert/strict";
import { test } from "node:test";
import { istem, odalar, type OdaTuru } from "./odalar.ts";

test("her odanın açısı ve dekorları kendine özgü, her dekor isteme giriyor", () => {
  const liste = Object.values(odalar);
  const dekorlar = liste.flatMap((o) => [...o.dekorlar]);
  assert.equal(new Set(liste.map((o) => o.aci)).size, liste.length);
  assert.equal(new Set(dekorlar).size, dekorlar.length);
  for (const [tur, oda] of Object.entries(odalar)) {
    oda.dekorlar.forEach((dekor, i) => {
      const metin = istem(tur as OdaTuru, i, "3:2");
      assert.ok(metin.includes(dekor) && metin.includes(oda.aci) && metin.includes("120 cm wide and 80 cm high"));
    });
  }
});
