"use client";

import { useState } from "react";
import { gonderIndir } from "@/lib/indir";
import { MetinOnerisi } from "../../yeni/oneri";
import type { BilgiSatiri } from "@/lib/trendyol/bilgi-verisi";

const YOL = "/guncelle/bilgi/dosya";
const alan = "mt-1 block w-full rounded border border-stone-300 bg-white px-2 py-1.5";

export function BilgiGuncelleme({ liste }: { liste: BilgiSatiri[] }) {
  const [asil, setAsil] = useState(liste);
  const [urunler, setUrunler] = useState(liste);
  const [secili, setSecili] = useState<Record<string, boolean>>(() => Object.fromEntries(liste.map((u) => [u.model, u.desiFarki > 0])));
  const [bekliyor, setBekliyor] = useState(false);
  const [mesaj, setMesaj] = useState<{ tamam: boolean; metin: string } | null>(null);

  async function indir() {
    setBekliyor(true);
    setMesaj(null);
    try {
      const form = new FormData();
      form.set("degisimler", JSON.stringify(urunler.filter((u) => secili[u.model])));
      const ad = await gonderIndir(YOL, form);
      const yeni = urunler.map((u) => (secili[u.model] ? { ...u, desiFarki: 0 } : u));
      setAsil(asil.map((a, i) => (secili[a.model] ? yeni[i] : a)));
      setUrunler(yeni);
      setSecili({});
      setMesaj({ tamam: true, metin: `${ad} indi. Trendyol'da ürün bilgilerini güncellediğiniz ekrandan yükleyin.` });
    } catch (hata) {
      setMesaj({ tamam: false, metin: hata instanceof Error ? hata.message : "İşlem yapılamadı." });
    }
    setBekliyor(false);
  }

  function degistir(model: string, yeni: Partial<BilgiSatiri>) {
    setUrunler(urunler.map((u) => (u.model === model ? { ...u, ...yeni } : u)));
    setSecili({ ...secili, [model]: true });
  }

  const adet = urunler.filter((u) => secili[u.model]).length;
  return (
    <div className="mt-6 space-y-4 text-sm">
      <div className="rounded-md border border-stone-200 bg-white p-4">
        <button onClick={indir} disabled={bekliyor || !adet} className="rounded-md bg-stone-900 px-3 py-2 font-medium text-white hover:bg-stone-700 disabled:opacity-50">Güncelleme Excel&apos;ini indir ({adet} ürün)</button>
        {bekliyor && <p className="mt-3 text-stone-500">Çalışıyor…</p>}
        {mesaj && <p role="status" className={`mt-3 ${mesaj.tamam ? "text-green-700" : "text-red-700"}`}>{mesaj.metin}</p>}
      </div>
      {urunler.map((u) => {
        const once = asil.find((a) => a.model === u.model)!;
        const degisen = [u.baslik !== once.baslik && "başlık", u.aciklama !== once.aciklama && "açıklama", ...u.gorseller.map((g, i) => g !== once.gorseller[i] && `görsel ${i + 1}`), u.desiFarki > 0 && `${u.desiFarki} ölçünün desisi`].filter(Boolean);
        return (
          <details key={u.model} className="rounded-md border border-stone-200 bg-white px-4 py-3">
            <summary className="cursor-pointer">
              <span className="font-medium">{u.model}</span> · {u.varyant} varyant
              <span className={degisen.length ? "text-amber-700" : "text-stone-500"}> · {degisen.length ? `düzeltilecek: ${degisen.join(", ")}` : "değişiklik yok"}</span>
              <span className="block truncate text-stone-500">{once.baslik}</span>
            </summary>
            <div className="mt-3 space-y-3">
              <label className="flex items-center gap-2"><input type="checkbox" checked={!!secili[u.model]} onChange={(e) => setSecili({ ...secili, [u.model]: e.target.checked })} />Dosyaya ekle</label>
              <MetinOnerisi bilgiAl={() => ({ ad: once.baslik, tema: "" })} yaz={(o) => degistir(u.model, { baslik: o.baslik, aciklama: o.aciklama })} />
              <label className="block">Başlık ({u.baslik.length}/100)<input value={u.baslik} onChange={(e) => degistir(u.model, { baslik: e.target.value })} className={alan} /></label>
              <label className="block">Açıklama<textarea rows={4} value={u.aciklama} onChange={(e) => degistir(u.model, { aciklama: e.target.value })} className={alan} /></label>
              <div className="grid gap-3 sm:grid-cols-2">
                {u.gorseller.map((g, i) => (
                  <div key={i} className="flex items-center gap-3">
                    {g.startsWith("https://") ? (
                      // eslint-disable-next-line @next/next/no-img-element -- Trendyol'daki görselin küçük önizlemesi
                      <img src={g} alt="" loading="lazy" referrerPolicy="no-referrer" className="h-18 w-12 shrink-0 rounded border border-stone-200 object-cover" />
                    ) : <span className="h-18 w-12 shrink-0 rounded border border-dashed border-stone-300" />}
                    <label className="block min-w-0 flex-1">Görsel {i + 1}
                      <input value={g} placeholder="https://" onChange={(e) => degistir(u.model, { gorseller: u.gorseller.with(i, e.target.value.trim()) })} className={alan} />
                    </label>
                  </div>
                ))}
              </div>
            </div>
          </details>
        );
      })}
    </div>
  );
}
