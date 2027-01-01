"use client";

import { useState } from "react";
import { bitisCoz } from "@/lib/kampanya";
import { alan, tarihYaz } from "./ortak";

export type Bitis = { bitis: string; bitisSaati: string | null };

/** Trendyol'daki bitiş günü ve saati yazılır, son geçerli gün bildirilir (K-70). */
export function BitisAlani({ ad = "Bitiş", ilk, enAz, degisti }: { ad?: string; ilk?: Bitis; enAz: string; degisti: (b: Bitis) => void }) {
  const [gun, setGun] = useState(ilk?.bitis ?? "");
  const [saat, setSaat] = useState(ilk?.bitisSaati ?? "");
  const yaz = (g: string, s: string) => {
    setGun(g);
    setSaat(s);
    degisti(bitisCoz(g, s));
  };
  const { bitis } = bitisCoz(gun, saat);
  return (
    <div>
      <div className="grid grid-cols-[1fr_7rem] gap-2">
        <label className="text-stone-600">{ad}<input type="date" value={gun} min={enAz} onChange={(e) => yaz(e.target.value, saat)} className={alan} /></label>
        <label className="text-stone-600">Saati<input type="time" value={saat} onChange={(e) => yaz(gun, e.target.value)} className={alan} /></label>
      </div>
      <p className="mt-1 text-stone-500">{bitis !== gun ? `Gece yarısı bittiği için son gün ${tarihYaz(bitis)} sayılır.` : "Trendyol'da yazan saati girin; boşsa gün sonu sayılır."}</p>
    </div>
  );
}
