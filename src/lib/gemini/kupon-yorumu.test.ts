import assert from "node:assert/strict";
import { test } from "node:test";
import { yorumOku, type YorumSatiri } from "./kupon-yorumu.ts";

const s = (no: number, kullanilan: number): YorumSatiri => ({ no, kullanilan, tur: "", tarih: "", indirim: "", kapsam: "" });

test("az kullanılmış kupona karar verdirilmez, uydurma kupon atılır", () => {
  const k = (no: number, karar: string) => ({ no, karar, gerekce: "g" });
  const y = yorumOku({ ozet: "o", kuponlar: [k(1, "tekrarla"), k(2, "bırak"), k(9, "bırak"), k(3, "belki")], oneriler: ["a", 5] }, [s(1, 3), s(2, 40), s(3, 40)]);
  assert.deepEqual(y, { ozet: "o", oneriler: ["a"], kuponlar: [{ no: 1, karar: "veri yetersiz", gerekce: "g" }, { no: 2, karar: "bırak", gerekce: "g" }] });
  assert.equal(yorumOku({ ozet: "o" }, []), null);
});
