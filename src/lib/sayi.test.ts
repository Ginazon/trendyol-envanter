import assert from "node:assert/strict";
import { test } from "node:test";
import { sayiOku } from "./sayi.ts";

test("Türkçe ve noktalı sayı yazımları", () => {
  for (const [yazi, beklenen] of [
    ["1.239,90", 1239.9], ["1239,9", 1239.9], ["1239.9", 1239.9], ["1.239", 1239],
    ["265", 265], ["12.345.678,5", 12345678.5], [" 390 ₺", 390], ["0", 0], ["", null],
    ["abc", undefined], ["-5", undefined], ["1,234", undefined], ["1.23.4", undefined],
  ] as const) assert.equal(sayiOku(yazi), beklenen, yazi);
});
