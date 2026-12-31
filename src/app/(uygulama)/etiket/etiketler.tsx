"use client";

import { useEffect, useRef, useState } from "react";
import { etiketCiz, talimatCiz, type Uretici } from "@/lib/etiket/ciz";
import { etiketPdf, type Sayfa, siyahBeyaz } from "@/lib/etiket/pdf";

type Urun = { model: string; ad: string; olculer: { barkod: string; olcu: string }[] };
const alan = "mt-1 block rounded border border-stone-300 bg-white px-2 py-1.5";
const sinirla = (n: number, enAz: number, enCok: number) => Math.min(enCok, Math.max(enAz, Math.round(n) || enAz));

function indir(blob: Blob, ad: string) {
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = ad;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function Etiketler({ uretici, urunler }: { uretici: Uretici; urunler: Urun[] }) {
  const [model, setModel] = useState(urunler[0]?.model ?? "");
  const [adetler, setAdetler] = useState<Record<string, number>>({});
  const [olcu, setOlcu] = useState({ en: 100, boy: 100 });
  const [mesaj, setMesaj] = useState<{ tamam: boolean; metin: string } | null>(null);
  const tuval = useRef<HTMLCanvasElement>(null);

  const en = sinirla(olcu.en, 40, 110);
  const boy = sinirla(olcu.boy, 30, 200);
  const urun = urunler.find((u) => u.model === model);
  const ornek = urun?.olculer.find((o) => adetler[o.barkod]) ?? urun?.olculer[0];
  const secili = urunler.flatMap((u) => u.olculer.flatMap((o) => (adetler[o.barkod] ? [{ ...o, model: u.model, adet: adetler[o.barkod] }] : [])));
  const toplam = secili.reduce((n, s) => n + s.adet, 0);

  useEffect(() => {
    if (tuval.current && ornek) etiketCiz(tuval.current, en, boy, uretici, { ...ornek, model });
  }, [ornek, model, en, boy, uretici]);

  const adetYaz = (barkodlar: string[], adet: number) => setAdetler({ ...adetler, ...Object.fromEntries(barkodlar.map((b) => [b, adet])) });

  function pdfIndir() {
    const c = document.createElement("canvas");
    const sayfalar: Sayfa[] = [];
    for (const s of secili) {
      if (!etiketCiz(c, en, boy, uretici, s)) return setMesaj({ tamam: false, metin: "Yazılar bu etikete sığmıyor; etiketi büyütün." });
      sayfalar.push({ enMm: en, boyMm: boy, en: c.width, boy: c.height, adet: s.adet, bitler: siyahBeyaz(c.getContext("2d")!.getImageData(0, 0, c.width, c.height)) });
    }
    indir(new Blob([new Uint8Array(etiketPdf(sayfalar))], { type: "application/pdf" }), "woodretro-etiket.pdf");
    setMesaj({ tamam: true, metin: `${toplam} etiket hazırlandı. Yazdırırken kâğıdı ${en} × ${boy} mm, ölçeği %100 (gerçek boyut) seçin.` });
  }

  function talimatIndir() {
    const c = document.createElement("canvas");
    if (!talimatCiz(c, uretici)) return setMesaj({ tamam: false, metin: "Kullanım talimatı görsele sığmıyor; Ayarlar'dan kısaltın." });
    c.toBlob((b) => b && indir(b, "kullanim-talimati.jpg"), "image/jpeg", 0.92);
    setMesaj({ tamam: true, metin: "Görsel indi. Trendyol Görsel Kütüphanesi'ne yükleyin, linkini Ayarlar'daki \"Kullanım talimatı görseli\" kutusuna yapıştırın." });
  }

  const olcuKutusu = (ad: string, anahtar: "en" | "boy") => (
    <label>{ad}
      <input type="number" min={anahtar === "en" ? 40 : 30} max={anahtar === "en" ? 110 : 200} value={olcu[anahtar] || ""} onChange={(e) => setOlcu({ ...olcu, [anahtar]: e.target.valueAsNumber })} className={`${alan} w-24`} />
    </label>
  );

  return (
    <div className="mt-6 space-y-6 text-sm">
      {!urun ? <p>Önce Yeni ürün sayfasından tasarım ekleyin.</p> : (
        <section className="grid items-start gap-6 rounded-md border border-stone-200 bg-white p-4 lg:grid-cols-2">
          <div className="space-y-4">
            <label className="block">Ürün
              <select value={model} onChange={(e) => setModel(e.target.value)} className={`${alan} w-full`}>
                {urunler.map((u) => <option key={u.model} value={u.model}>{u.model} · {u.ad}</option>)}
              </select>
            </label>
            <div className="flex flex-wrap gap-2">
              <button onClick={() => adetYaz(urun.olculer.map((o) => o.barkod), 2)} className="rounded border border-stone-300 px-2 py-1 hover:bg-stone-100">Her ölçüden 2</button>
              <button onClick={() => setAdetler({})} className="rounded border border-stone-300 px-2 py-1 hover:bg-stone-100">Hepsini temizle</button>
            </div>
            <div className="grid grid-cols-2 gap-2">
              {urun.olculer.map((o) => (
                <label key={o.barkod} className="flex items-center justify-between gap-2">{o.olcu} cm
                  <input type="number" min={0} max={200} value={adetler[o.barkod] || ""} placeholder="0" onChange={(e) => adetYaz([o.barkod], sinirla(e.target.valueAsNumber, 0, 200))} className="w-20 rounded border border-stone-300 px-2 py-1" />
                </label>
              ))}
            </div>
            <div className="flex gap-4">{olcuKutusu("Etiket eni (mm)", "en")}{olcuKutusu("Etiket boyu (mm)", "boy")}</div>
            <button onClick={pdfIndir} disabled={!toplam} className="rounded-md bg-stone-900 px-3 py-2 font-medium text-white hover:bg-stone-700 disabled:opacity-50">{toplam ? `${toplam} etiketi indir (PDF)` : "Etiket adedi yazın"}</button>
            {secili.some((s) => s.model !== model) && <p className="text-stone-600">Başka ürünlerden seçtikleriniz de dosyada: {[...new Set(secili.map((s) => s.model))].join(", ")}</p>}
          </div>
          <canvas ref={tuval} role="img" aria-label="Etiket önizlemesi" className="w-full max-w-lg border border-stone-300" />
        </section>
      )}
      <section className="rounded-md border border-stone-200 bg-white p-4">
        <h2 className="font-medium">Kullanım talimatı görseli</h2>
        <p className="mt-1 mb-3 text-stone-600">Bütün ürünlerde aynıdır; bir kez yükleyip linkini Ayarlar&apos;a yapıştırmanız yeterli.</p>
        <button onClick={talimatIndir} className="rounded-md border border-stone-300 px-3 py-2 font-medium hover:bg-stone-100">Görseli indir (JPG)</button>
      </section>
      {mesaj && <p role="status" className={mesaj.tamam ? "text-green-700" : "text-red-700"}>{mesaj.metin}</p>}
    </div>
  );
}
