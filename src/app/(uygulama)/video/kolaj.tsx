"use client";

import { zipSync } from "fflate";
import { useEffect, useRef, useState } from "react";
import { indir } from "@/lib/indir";
import { jpg } from "@/lib/mockup/ciz";
import { dosyaKoku } from "@/lib/mockup/yerlesim";
import type { Resim } from "@/lib/video/ciz";
import { bolumOner, EN_COK_SAYFA, type Sayfa, SAYFA_BOY, SAYFA_EN, sayfalar } from "@/lib/video/kolaj";
import { sayfaCiz } from "@/lib/video/kolaj-ciz";
import type { Senaryo, Tarz } from "@/lib/video/senaryo";
import type { Oda } from "./studyo";

const dugme = "rounded-md border border-stone-300 bg-white px-3 py-2 font-medium hover:bg-stone-100 disabled:opacity-50";

/** Anlatımdaki metin ve kutulardan kaydırmalı gönderi; ayrıca yapay zekâ isteği yapılmaz (K-79). */
export function Kolaj({ tarz, model, marka, resim, odalar, senaryo, gorunur }: { tarz: Tarz; model: string; marka: string; resim: Resim; odalar: Oda[]; senaryo: Senaryo; gorunur: boolean }) {
  const [acik, setAcik] = useState(false);
  const [secim, setSecim] = useState<number[] | null>(null);
  const [mesgul, setMesgul] = useState(false);
  const [hata, setHata] = useState<string | null>(null);
  const kutu = useRef<HTMLDivElement>(null);
  const secili = (secim ?? bolumOner(senaryo)).filter((n) => n < senaryo.bolumler.length);
  const liste = sayfalar(secili, odalar.length);
  const sigan = liste.filter((s) => s.tur === "bolum").length;
  const sira = JSON.stringify(liste);

  useEffect(() => {
    if (!acik || !gorunur) return;
    const girdi = { resim, odalar: odalar.map((o) => o.resim), senaryo, tarz, marka };
    const tuvaller = kutu.current?.querySelectorAll("canvas") ?? [];
    (JSON.parse(sira) as Sayfa[]).forEach((s, n) => {
      const c = tuvaller[n]?.getContext("2d");
      if (c) sayfaCiz(c, s, girdi);
    });
  }, [acik, gorunur, resim, odalar, senaryo, tarz, marka, sira]);

  async function indirHepsi() {
    setHata(null);
    setMesgul(true);
    try {
      const tuvaller = [...(kutu.current?.querySelectorAll("canvas") ?? [])];
      const dosyalar = await Promise.all(tuvaller.map(async (c, n) => [`${String(n + 1).padStart(2, "0")}.jpg`, new Uint8Array(await (await jpg(c)).arrayBuffer())] as const));
      indir(new Blob([zipSync(Object.fromEntries(dosyalar), { level: 0 }) as Uint8Array<ArrayBuffer>], { type: "application/zip" }), `${dosyaKoku(model)}-${tarz}-kaydirmali.zip`);
    } catch {
      setHata("Görseller hazırlanamadı, tekrar deneyin.");
    }
    setMesgul(false);
  }

  return (
    <details className="mt-6 rounded-md border border-stone-200 bg-white p-4" onToggle={(e) => setAcik(e.currentTarget.open)}>
      <summary className="cursor-pointer font-medium">Kaydırmalı gönderi ({liste.length} görsel)</summary>
      <p className="mt-2 max-w-3xl text-stone-600">Yukarıdaki metin ve kutulardan hazırlanır, ek ücreti yoktur. Metni veya detayı değiştirmek için ilgili bölümü düzeltin; odaları sayfanın başından seçin.</p>
      <fieldset className="mt-3">
        <legend className="text-stone-600">Gönderide yer alacak bölümler</legend>
        <div className="mt-1 grid gap-x-4 gap-y-1 sm:grid-cols-2">
          {senaryo.bolumler.map((b, n) => n > 0 && (
            <label key={n} className="flex items-start gap-2">
              <input type="checkbox" className="mt-1" checked={secili.includes(n)} onChange={() => setSecim(secili.includes(n) ? secili.filter((x) => x !== n) : [...secili, n].sort((x, y) => x - y))} />
              <span>{n + 1}. {b.metin}</span>
            </label>
          ))}
        </div>
      </fieldset>
      {sigan < secili.length && <p className="mt-2 text-amber-700">Gönderi en çok {EN_COK_SAYFA} görsel; son {secili.length - sigan} bölüm sığmadı.</p>}
      <div ref={kutu} className="mt-4 flex gap-3 overflow-x-auto pb-2">
        {liste.map((s, n) => <canvas key={n} width={SAYFA_EN} height={SAYFA_BOY} role="img" aria-label={`${n + 1}. görsel`} className="w-52 shrink-0 rounded bg-stone-200" />)}
      </div>
      <div className="mt-3 flex flex-wrap items-center gap-3">
        <button disabled={mesgul} onClick={() => void indirHepsi()} className={dugme}>Metni onayla ve görselleri indir (zip)</button>
        <button onClick={() => void navigator.clipboard.writeText(senaryo.gonderi)} className={dugme}>Açıklamayı kopyala</button>
      </div>
      {hata && <p role="alert" className="mt-2 text-red-700">{hata}</p>}
    </details>
  );
}
