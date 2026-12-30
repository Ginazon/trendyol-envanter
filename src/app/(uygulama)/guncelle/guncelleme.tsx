"use client";

import { useState } from "react";
import { para } from "@/lib/sayi";
import type { Islem } from "@/lib/trendyol/stok-fiyat";
import type { Karsilastirma } from "./ortak";

type Satir = Karsilastirma["satirlar"][number];
type Model = { model: string; ad: string; durum: string | null; satirlar: Satir[]; farkli: number };

const ISLEM_ADLARI: [Islem, string][] = [["yok", "Değişiklik yok"], ["fiyat", "Fiyatı güncelle"], ["kapat", "Satışa kapat (stok 0)"], ["ac", "Satışa aç"], ["sil", "Sil"]];
const gruplar = { kanvas: "Kanvas", beklemede: "Beklemede", yeni: "Sistemde olmayan" } as const;
type Grup = keyof typeof gruplar;
const grupBul = (m: Model): Grup => (m.durum === null ? "yeni" : m.durum === "beklemede" ? "beklemede" : "kanvas");
const fiyatFarkli = (s: Satir) => s.sistemFiyati !== null && s.sistemFiyati !== s.fiyat;

function modellere(satirlar: Satir[]): Model[] {
  const harita = new Map<string, Satir[]>();
  satirlar.forEach((s) => harita.set(s.model, [...(harita.get(s.model) ?? []), s]));
  return [...harita].map(([model, liste]) => ({ model, ad: liste[0].ad, durum: liste.find((s) => s.durum)?.durum ?? null, satirlar: liste.toSorted((a, b) => a.fiyat - b.fiyat), farkli: liste.filter(fiyatFarkli).length }));
}

async function gonder(yol: string, form: FormData) {
  const yanit = await fetch(yol, { method: "POST", body: form });
  if (!yanit.ok) throw new Error((await yanit.json().catch(() => null))?.hata ?? "Sunucu yanıt vermedi, tekrar deneyin.");
  return yanit;
}

export function Guncelleme() {
  const [dosya, setDosya] = useState<File | null>(null);
  const [modeller, setModeller] = useState<Model[]>([]);
  const [olmayan, setOlmayan] = useState<string[]>([]);
  const [islemler, setIslemler] = useState<Record<string, Islem>>({});
  const [grup, setGrup] = useState<Grup>("kanvas");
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
      setModeller([]);
      setOlmayan([]);
      if (!secilen) return null;
      const form = new FormData();
      form.set("dosya", secilen);
      const veri: Karsilastirma = await (await gonder("/guncelle/incele", form)).json();
      const liste = modellere(veri.satirlar);
      setModeller(liste);
      setOlmayan(veri.dosyadaOlmayan);
      setIslemler(Object.fromEntries(liste.filter((m) => m.farkli).map((m) => [m.model, "fiyat"])));
      setGrup("kanvas");
      setDosya(secilen);
      return null;
    });

  const indir = (tur: "stok" | "sil") =>
    calistir(async () => {
      if (tur === "sil" && !confirm(`${silinecek} barkod için silme dosyası hazırlanacak. Trendyol'a yüklerseniz silme geri alınamayabilir. Devam edilsin mi?`)) return null;
      const form = new FormData();
      form.set("dosya", dosya!);
      form.set("tur", tur);
      form.set("islemler", JSON.stringify(islemler));
      const yanit = await gonder("/guncelle/dosya", form);
      const ad = yanit.headers.get("content-disposition")?.match(/filename="(.+)"/)?.[1] ?? "woodretro.xlsx";
      const url = URL.createObjectURL(await yanit.blob());
      const a = document.createElement("a");
      a.href = url;
      a.download = ad;
      a.click();
      setTimeout(() => URL.revokeObjectURL(url), 10_000);
      return `${ad} indi. Trendyol'a siz yükleyene kadar hiçbir şey değişmez.`;
    });

  const islemi = (m: Model) => islemler[m.model] ?? "yok";
  const silinecek = modeller.filter((m) => islemi(m) === "sil").reduce((n, m) => n + m.satirlar.length, 0);
  const guncellenecek = modeller.some((m) => ["fiyat", "kapat", "ac"].includes(islemi(m)));
  const gorunen = modeller.filter((m) => grupBul(m) === grup);
  const dugme = "rounded-md border border-stone-300 px-3 py-2 font-medium hover:bg-stone-100 disabled:opacity-50";

  return (
    <div className="mt-6 space-y-4 text-sm">
      <div className="rounded-md border border-stone-200 bg-white p-4">
        <label className="block font-medium">Stok &amp; Fiyat dosyası
          <input type="file" accept=".xlsx" disabled={bekliyor} className="mt-1 block font-normal" onChange={(e) => sec(e.currentTarget.files?.[0] ?? null)} />
        </label>
        {dosya && (
          <div className="mt-4 flex flex-wrap gap-3">
            <button onClick={() => indir("stok")} disabled={bekliyor || !guncellenecek} className="rounded-md bg-stone-900 px-3 py-2 font-medium text-white hover:bg-stone-700 disabled:opacity-50">Stok ve fiyat Excel&apos;ini indir</button>
            <button onClick={() => indir("sil")} disabled={bekliyor || !silinecek} className={dugme}>Silme Excel&apos;ini indir{silinecek > 0 && ` (${silinecek} barkod)`}</button>
          </div>
        )}
        {bekliyor && <p className="mt-3 text-stone-500">Çalışıyor…</p>}
        {mesaj && <p role="status" className={`mt-3 ${mesaj.tamam ? "text-green-700" : "text-red-700"}`}>{mesaj.metin}</p>}
      </div>
      {olmayan.length > 0 && <p className="rounded-md bg-amber-50 p-3">Sistemde var, bu dosyada yok ({olmayan.length} barkod): {olmayan.slice(0, 20).join(", ")}{olmayan.length > 20 && "…"}</p>}
      {dosya && (
        <>
          <div className="flex flex-wrap items-center gap-3">
            {(Object.keys(gruplar) as Grup[]).map((g) => (
              <button key={g} onClick={() => setGrup(g)} className={g === grup ? "font-medium underline" : "text-stone-600"}>{gruplar[g]} ({modeller.filter((m) => grupBul(m) === g).length})</button>
            ))}
            {gorunen.length > 0 && (
              <label className="ml-auto">Listedekilerin hepsi:{" "}
                <select value="" onChange={(e) => setIslemler({ ...islemler, ...Object.fromEntries(gorunen.map((m) => [m.model, e.target.value as Islem])) })} className="rounded border border-stone-300 bg-white px-2 py-1">
                  <option value="" disabled>Seçin</option>
                  {ISLEM_ADLARI.map(([k, ad]) => <option key={k} value={k}>{ad}</option>)}
                </select>
              </label>
            )}
          </div>
          <div className="divide-y divide-stone-200 rounded-md border border-stone-200 bg-white">
            {!gorunen.length && <p className="p-4 text-stone-500">Bu grupta ürün yok.</p>}
            {gorunen.map((m) => (
              <div key={m.model} className="flex items-start gap-3 px-4 py-3">
                <details className="min-w-0 flex-1">
                  <summary className="cursor-pointer">
                    <span className="font-medium">{m.model}</span> · {m.satirlar.length} varyant · {m.satirlar.every((s) => s.stok === 0) ? "satışa kapalı" : "satışta"}
                    {m.farkli > 0 && <span className="text-amber-700"> · {m.farkli} fiyat farklı</span>}
                    <span className="block truncate text-stone-500">{m.ad}</span>
                  </summary>
                  <div className="overflow-x-auto">
                    <table className="mt-3 w-full text-left">
                      <thead className="text-stone-500"><tr><th className="font-normal">Barkod</th><th className="font-normal">Ölçü</th><th className="font-normal">Trendyol fiyatı</th><th className="font-normal">Sistem fiyatı</th><th className="font-normal">Stok</th></tr></thead>
                      <tbody>
                        {m.satirlar.map((s) => (
                          <tr key={s.barkod}><td className="py-1 pr-3">{s.barkod}</td><td className="pr-3">{s.olcu ?? "—"}</td><td className="pr-3">{para(s.fiyat)}</td><td className={`pr-3 ${fiyatFarkli(s) ? "font-medium text-amber-700" : ""}`}>{para(s.sistemFiyati)}</td><td>{s.stok}</td></tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                </details>
                <select aria-label={`${m.model} işlemi`} value={islemi(m)} onChange={(e) => setIslemler({ ...islemler, [m.model]: e.target.value as Islem })} className="rounded border border-stone-300 bg-white px-2 py-1">
                  {ISLEM_ADLARI.map(([k, ad]) => <option key={k} value={k} disabled={k === "fiyat" && !m.farkli}>{ad}</option>)}
                </select>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
