"use client";

import { useState } from "react";
import { bitisCoz } from "@/lib/kampanya";
import { alan, tarihYaz } from "./ortak";

export type Bitis = { bitis: string; bitisSaati: string | null };

const iki = (n: number) => String(n).padStart(2, "0");
const SAATLER = Array.from({ length: 24 }, (_, i) => iki(i));
const DAKIKALAR = [...Array.from({ length: 12 }, (_, i) => iki(i * 5)), "59"];

/** Trendyol'daki bitiş günü ve saati yazılır, son geçerli gün bildirilir (K-70). */
export function BitisAlani({ ad = "Bitiş", ilk, enAz, degisti }: { ad?: string; ilk?: Bitis; enAz: string; degisti: (b: Bitis) => void }) {
  const [gun, setGun] = useState(ilk?.bitis ?? "");
  const [saat, setSaat] = useState(ilk?.bitisSaati ?? "");
  const yaz = (g: string, s: string) => {
    setGun(g);
    setSaat(s);
    degisti(bitisCoz(g, s));
  };
  const [sa, dk] = saat ? saat.split(":") : ["", "00"];
  const { bitis } = bitisCoz(gun, saat);
  return (
    <div>
      <div className="flex flex-wrap gap-2">
        <label className="min-w-36 flex-1 text-stone-600">{ad}<input type="date" value={gun} min={enAz} onChange={(e) => yaz(e.target.value, saat)} className={alan} /></label>
        {/* Tarayıcının saat kutusu dile göre ÖÖ/ÖS gösterebiliyor; 24 saat için liste kullanılır. */}
        <div className="text-stone-600">Saati
          <div className="flex items-center gap-1">
            <select aria-label="Saat" value={sa} onChange={(e) => yaz(gun, e.target.value && `${e.target.value}:${dk}`)} className={alan}>
              <option value="">Gün sonu</option>
              {SAATLER.map((s) => <option key={s}>{s}</option>)}
            </select>
            {sa && <>
              <span className="mt-1">:</span>
              <select aria-label="Dakika" value={dk} onChange={(e) => yaz(gun, `${sa}:${e.target.value}`)} className={alan}>
                {(DAKIKALAR.includes(dk) ? DAKIKALAR : [...DAKIKALAR, dk].toSorted()).map((d) => <option key={d}>{d}</option>)}
              </select>
            </>}
          </div>
        </div>
      </div>
      <p className="mt-1 text-stone-500">{bitis !== gun ? `Gece yarısı bittiği için son gün ${tarihYaz(bitis)} sayılır.` : "Trendyol'da yazan saati seçin; seçmezseniz gün sonu sayılır."}</p>
    </div>
  );
}
