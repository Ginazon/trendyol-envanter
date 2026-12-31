"use client";

import { useState } from "react";
import { gonder, gonderIndir } from "@/lib/indir";
import { MetinOnerisi } from "../../yeni/oneri";
import type { BilgiSatiri } from "./dosya/route";

const YOL = "/guncelle/bilgi/dosya";
const alan = "mt-1 block w-full rounded border border-stone-300 bg-white px-2 py-1.5";

export function BilgiGuncelleme() {
  const [dosya, setDosya] = useState<File | null>(null);
  const [asil, setAsil] = useState<BilgiSatiri[]>([]);
  const [urunler, setUrunler] = useState<BilgiSatiri[]>([]);
  const [secili, setSecili] = useState<Record<string, boolean>>({});
  const [bekliyor, setBekliyor] = useState(false);
  const [mesaj, setMesaj] = useState<{ tamam: boolean; metin: string } | null>(null);

  async function calistir(is: () => Promise<string | null>) {
    setBekliyor(true);
    setMesaj(null);
    try {
      const metin = await is();
      if (metin) setMesaj({ tamam: true, metin });
    } catch (hata) {
      setMesaj({ tamam: false, metin: hata instanceof Error ? hata.message : "İşlem yapılamadı." });
    }
    setBekliyor(false);
  }

  const sec = (secilen: File | null) =>
    calistir(async () => {
      setDosya(null);
      setUrunler([]);
      if (!secilen) return null;
      const form = new FormData();
      form.set("dosya", secilen);
      const liste: BilgiSatiri[] = await (await gonder(YOL, form)).json();
      setAsil(liste);
      setUrunler(liste);
      setSecili(Object.fromEntries(liste.map((u) => [u.model, u.desiFarki > 0])));
      setDosya(secilen);
      return liste.length ? null : "Dosyada yayında kanvas tasarım yok. Önce İçe aktar sayfasını kullanın.";
    });

  const indir = () =>
    calistir(async () => {
      const form = new FormData();
      form.set("dosya", dosya!);
      form.set("degisimler", JSON.stringify(urunler.filter((u) => secili[u.model])));
      return `${await gonderIndir(YOL, form)} indi. Trendyol'da Ürünleriniz dosyasını indirdiğiniz ekrandan yükleyin.`;
    });

  function degistir(model: string, yeni: Partial<BilgiSatiri>) {
    setUrunler(urunler.map((u) => (u.model === model ? { ...u, ...yeni } : u)));
    setSecili({ ...secili, [model]: true });
  }

  const adet = urunler.filter((u) => secili[u.model]).length;
  return (
    <div className="mt-6 space-y-4 text-sm">
      <div className="rounded-md border border-stone-200 bg-white p-4">
        <label className="block font-medium">Ürünleriniz dosyası
          <input type="file" accept=".xlsx" disabled={bekliyor} className="mt-1 block font-normal" onChange={(e) => sec(e.currentTarget.files?.[0] ?? null)} />
        </label>
        {dosya && <button onClick={indir} disabled={bekliyor || !adet} className="mt-4 rounded-md bg-stone-900 px-3 py-2 font-medium text-white hover:bg-stone-700 disabled:opacity-50">Güncelleme Excel&apos;ini indir ({adet} ürün)</button>}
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
