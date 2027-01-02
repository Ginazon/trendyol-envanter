"use client";

import Link from "next/link";
import { useState } from "react";
import { type Etiket, SURESIZ } from "@/lib/kampanya";
import { para } from "@/lib/sayi";
import { OnayDugmesi } from "./urunler/onay";
import { bitisYaz, tarihYaz } from "./kampanya/ortak";

export type OlcuFiyati = { olcu: string; normal: number; satis: number; kuponlu: number | null };
export type Kart = {
  model: string; ad: string; gorsel: string | null; link: string | null; durum: "yayinda" | "onay" | "taslak";
  olcu: number; fiyatlar: OlcuFiyati[]; biten: number; etiketler: Etiket[]; dinlenme: string | null;
};

const suren = (k: Kart, kupon: boolean) => k.etiketler.some((e) => e.basladi && (e.tur === "kupon") === kupon);
const suzgecler: [string, (k: Kart) => boolean][] = [
  ["Hepsi", () => true],
  ["Kampanyada", (k) => suren(k, false)],
  ["Kuponlu", (k) => suren(k, true)],
  ["Kampanyaya hazır", (k) => k.durum === "yayinda" && !k.dinlenme],
  ["Fiyatı dinleniyor", (k) => k.dinlenme !== null],
  ["Onay bekliyor", (k) => k.durum === "onay"],
  ["Taslak", (k) => k.durum === "taslak"],
  ["Stoğu biten", (k) => k.biten > 0],
];
const aralik = (n: number[]) => {
  const [az, cok] = [Math.min(...n), Math.max(...n)];
  return az === cok ? `${para(az)} TL` : `${para(az)} – ${para(cok)} TL`;
};

function Fiyatlar({ fiyatlar, olcu, yayinda }: { fiyatlar: OlcuFiyati[]; olcu: number; yayinda: boolean }) {
  if (!fiyatlar.length) return <p>Fiyat yok<span className="block text-stone-500">{olcu} ölçü</span></p>;
  const indirimli = fiyatlar.some((f) => f.satis < f.normal);
  const kuponlu = fiyatlar.flatMap((f) => (f.kuponlu === null ? [] : [f.kuponlu]));
  return (
    <div>
      <p className="text-stone-500">{yayinda ? "Şu anki satış fiyatı" : "Satış fiyatı"}</p>
      <p className={`font-medium ${indirimli ? "text-orange-800" : ""}`}>{aralik(fiyatlar.map((f) => f.satis))}</p>
      {indirimli && <p className="text-stone-500 line-through">{aralik(fiyatlar.map((f) => f.normal))}</p>}
      {kuponlu.length > 0 && <p className="text-violet-900">Kuponla {aralik(kuponlu)}</p>}
      <details className="mt-1">
        <summary className="cursor-pointer text-stone-600">{olcu} ölçü</summary>
        <ul className="mt-1 divide-y divide-stone-100">
          {fiyatlar.map((f) => (
            <li key={f.olcu} className="py-1">
              <span className="flex flex-wrap justify-between gap-x-2"><span>{f.olcu}</span><span>{f.satis < f.normal && <s className="mr-1 text-stone-500">{para(f.normal)}</s>}{para(f.satis)}</span></span>
              {f.kuponlu !== null && <span className="block text-right text-violet-900">kuponla {para(f.kuponlu)}</span>}
            </li>
          ))}
        </ul>
      </details>
    </div>
  );
}

const sticker = "rounded px-1.5 py-0.5 text-xs font-medium";
const kucuk = (s: string) => s.toLocaleLowerCase("tr-TR");

export function UrunKartlari({ kartlar }: { kartlar: Kart[] }) {
  const [secili, setSecili] = useState(0);
  const [ara, setAra] = useState("");
  const gorunen = kartlar.filter((k) => suzgecler[secili][1](k) && kucuk(`${k.model} ${k.ad}`).includes(kucuk(ara.trim())));

  return (
    <section className="mt-6 text-sm">
      <div className="flex flex-wrap items-center gap-2">
        {suzgecler.map(([ad, uygun], i) => {
          const n = kartlar.filter(uygun).length;
          return (n > 0 || i === 0 || i === secili) && (
            <button key={ad} type="button" aria-pressed={i === secili} onClick={() => setSecili(i)} className={`rounded-full border px-3 py-1 ${i === secili ? "border-stone-900 bg-stone-900 text-white" : "border-stone-300 bg-white hover:bg-stone-100"}`}>{ad} ({n})</button>
          );
        })}
        <input type="search" aria-label="Ürün ara" placeholder="Ürün ara" value={ara} onChange={(e) => setAra(e.target.value)} className="w-full rounded border border-stone-300 bg-white px-2 py-1.5 sm:ml-auto sm:w-44" />
      </div>
      {!gorunen.length && <p className="mt-4 text-stone-600">{kartlar.length ? "Bu süzgece uyan ürün yok." : "Henüz ürün yok."}</p>}
      <ul className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-3 lg:grid-cols-4">
        {gorunen.map((k) => (
          <li key={k.model} className="flex flex-col overflow-hidden rounded-md border border-stone-200 bg-white">
            <Link href={`/urunler?model=${encodeURIComponent(k.model)}`} className="block aspect-[2/3] bg-stone-100">
              {/* eslint-disable-next-line @next/next/no-img-element -- Trendyol'daki görsel */}
              {k.gorsel ? <img src={k.gorsel} alt={k.model} loading="lazy" referrerPolicy="no-referrer" className="h-full w-full object-cover" /> : <span className="flex h-full items-center justify-center text-stone-500">Görsel yok</span>}
            </Link>
            <div className="flex flex-1 flex-col gap-2 p-3">
              <div>
                <p className="font-medium break-words">{k.model}</p>
                <p className="line-clamp-2 text-stone-500" title={k.ad}>{k.ad}</p>
              </div>
              <Fiyatlar fiyatlar={k.fiyatlar} olcu={k.olcu} yayinda={k.durum === "yayinda"} />
              <div className="flex flex-wrap gap-1">
                {k.durum === "onay" && <span className={`${sticker} bg-sky-100 text-sky-900`}>Onay bekliyor</span>}
                {k.durum === "taslak" && <span className={`${sticker} bg-stone-200 text-stone-800`}>Taslak</span>}
                {k.biten > 0 && <span className={`${sticker} bg-red-100 text-red-800`}>Stok bitti: {k.biten} ölçü</span>}
                {k.etiketler.map((e) => (
                  <span key={e.id} className={`${sticker} ${!e.basladi ? "border border-dashed border-stone-400 text-stone-700" : e.tur === "kupon" ? "bg-violet-100 text-violet-900" : "bg-orange-100 text-orange-900"}`}>
                    {e.tur === "teklif" ? "Fiyat teklifi" : e.ad}
                    <span className="block font-normal">
                      {e.basladi ? e.bitis >= SURESIZ ? "süresiz" : `${bitisYaz(e.bitis, e.bitisSaati)} bitiyor` : `${tarihYaz(e.baslangic)} başlıyor`}{e.barkod < k.olcu && `, ${e.barkod} ölçüde`}
                    </span>
                  </span>
                ))}
                {k.dinlenme && <span className={`${sticker} bg-amber-100 text-amber-900`} title="Bu tarihten önce başlayan yeni kampanyada normal fiyatınız önceki fiyat sayılmaz.">Fiyatı dinleniyor<span className="block font-normal">{k.dinlenme >= SURESIZ ? "kupon sürdükçe yeni kampanyaya sokmayın" : `${tarihYaz(k.dinlenme)} gününe kadar yeni kampanyaya sokmayın`}</span></span>}
              </div>
              {k.durum === "onay" && <div className="mt-auto"><OnayDugmesi modeller={[k.model]} /></div>}
              {k.link && <a href={k.link} target="_blank" rel="noreferrer" className="mt-auto underline">Trendyol&apos;da aç</a>}
            </div>
          </li>
        ))}
      </ul>
    </section>
  );
}
