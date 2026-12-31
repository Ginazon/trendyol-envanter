"use client";

import { useEffect, useState } from "react";
import { gonderIndir } from "@/lib/indir";
import type { BilgiSatiri } from "@/lib/trendyol/bilgi-verisi";
import { bilgiFarki } from "@/lib/trendyol/bilgi-farki";
import { MetinOnerisi } from "../../yeni/oneri";
import { bilgileriKaydet } from "./islemler";

const YOL = "/guncelle/bilgi/dosya";
const alan = "mt-1 block w-full rounded border border-stone-300 bg-white px-2 py-1.5";

/** trendyol: son bilinen hali; kayit: gönderilmeyi bekleyen değişikliklerle birlikte. */
export function BilgiGuncelleme({ trendyol, kayit }: { trendyol: BilgiSatiri[]; kayit: BilgiSatiri[] }) {
  const [asil, setAsil] = useState(trendyol);
  const [kayitli, setKayitli] = useState(kayit);
  const [urunler, setUrunler] = useState(kayit);
  const [secili, setSecili] = useState<Record<string, boolean>>(() => Object.fromEntries(kayit.map((u, i) => [u.model, u.desiFarki > 0 || bilgiFarki(trendyol[i], u) !== null])));
  const [bekliyor, setBekliyor] = useState(false);
  const [mesaj, setMesaj] = useState<{ tamam: boolean; metin: string } | null>(null);

  const kaydedilmeyen = urunler.filter((u, i) => bilgiFarki(kayitli[i], u) !== null);
  const kirli = kaydedilmeyen.length > 0;
  useEffect(() => {
    if (!kirli) return;
    const uyar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", uyar);
    return () => window.removeEventListener("beforeunload", uyar);
  }, [kirli]);

  async function kaydet() {
    setBekliyor(true);
    setMesaj(null);
    const sonuc = await bilgileriKaydet(kaydedilmeyen.map(({ model, baslik, aciklama, gorseller }) => ({ model, baslik, aciklama, gorseller }))).catch(() => null);
    if (sonuc?.tamam) setKayitli(urunler);
    setMesaj({ tamam: !!sonuc?.tamam, metin: sonuc?.mesaj ?? "Bağlantı hatası, tekrar deneyin." });
    setBekliyor(false);
  }

  async function indir() {
    setBekliyor(true);
    setMesaj(null);
    try {
      const form = new FormData();
      form.set("degisimler", JSON.stringify(urunler.filter((u) => secili[u.model])));
      const ad = await gonderIndir(YOL, form);
      const yeni = urunler.map((u) => (secili[u.model] ? { ...u, desiFarki: 0 } : u));
      setAsil(asil.map((a, i) => (secili[a.model] ? yeni[i] : a)));
      setKayitli(kayitli.map((k, i) => (secili[k.model] ? yeni[i] : k)));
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
        <div className="flex flex-wrap items-center gap-3">
          <button onClick={kaydet} disabled={bekliyor || !kirli} className="rounded-md border border-stone-300 px-3 py-2 font-medium hover:bg-stone-100 disabled:opacity-50">Değişiklikleri kaydet</button>
          <button onClick={indir} disabled={bekliyor || !adet} className="rounded-md bg-stone-900 px-3 py-2 font-medium text-white hover:bg-stone-700 disabled:opacity-50">Güncelleme Excel&apos;ini indir ({adet} ürün)</button>
          {kirli && <span className="text-amber-700">{kaydedilmeyen.length} üründe kaydedilmemiş değişiklik var.</span>}
        </div>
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
              <span className={degisen.length ? "text-amber-700" : "text-stone-500"}> · {degisen.length ? `gönderilecek: ${degisen.join(", ")}` : "değişiklik yok"}</span>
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
