"use client";

import { zipSync } from "fflate";
import { useEffect, useRef, useState } from "react";
import type { Tur } from "@/lib/gemini/odalar";
import { jpg, kucult, olcuGorseli, urldenGorsel } from "@/lib/mockup/ciz";
import { dosyaKoku, enYakinSeri, kirp, type Olcu } from "@/lib/mockup/yerlesim";

type Kare = { durum: "bos" | "sirada" | "uretiliyor" } | { durum: "hazir"; url: string; blob: Blob } | { durum: "hata"; mesaj: string };
type Is = { ad: string; tur: Tur | "olcu" };

const ISLER: Is[] = [
  { ad: "Ana görsel (salon)", tur: "salon" },
  { ad: "Genç odası", tur: "genc" },
  { ad: "Yatak odası", tur: "yatak" },
  { ad: "Ölçü rehberi", tur: "olcu" },
  { ad: "Çalışma odası", tur: "calisma" },
  { ad: "Antre", tur: "antre" },
  { ad: "Salon 2", tur: "salon2" },
  { ad: "Detay", tur: "detay" },
];
const FIYAT_2K = 0.0504;
const FIYAT_1K = 0.0336;
const dolar = (n: number) => `${n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`;
const alan = "mt-1 block w-full rounded border border-stone-300 bg-white px-2 py-1.5";
const bosKareler = (): Kare[] => ISLER.map(() => ({ durum: "bos" }));

async function hataOku(yanit: Response) {
  const veri = await yanit.json().catch(() => null);
  return new Error(veri?.hata ?? "Sunucu yanıt vermedi, tekrar deneyin.");
}

async function kanepeliOda(yeni: boolean) {
  const yanit = await fetch("/mockup/kanepe", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ yeni }) });
  if (!yanit.ok) throw await hataOku(yanit);
  return urldenGorsel((await yanit.json()).url);
}

export function Studyo({ seriler, modeller, kanepeVar: ilkKanepe, hazir }: { seriler: { ad: string; olculer: Olcu[] }[]; modeller: string[]; kanepeVar: boolean; hazir: boolean }) {
  const [model, setModel] = useState("");
  const [seriNo, setSeriNo] = useState(0);
  const [resim, setResim] = useState<ImageBitmap | null>(null);
  const [kirpma, setKirpma] = useState({ x: 0.5, y: 0.5, yakinlik: 1 });
  const [kareler, setKareler] = useState<Kare[]>(bosKareler);
  const [kanepeVar, setKanepeVar] = useState(ilkKanepe);
  const [mesaj, setMesaj] = useState<string | null>(null);
  const onizleme = useRef<HTMLCanvasElement>(null);

  const { ad: seri, olculer } = seriler[seriNo];
  const olcu = olculer[Math.min(4, olculer.length - 1)];
  const oran = olcu.en / olcu.yukseklik;
  const parca = resim && kirp(resim.width, resim.height, oran, kirpma);
  const kok = dosyaKoku(model);
  const hazirSayisi = kareler.filter((k) => k.durum === "hazir").length;
  const calisiyor = kareler.some((k) => k.durum === "sirada" || k.durum === "uretiliyor");
  const basladi = kareler.some((k) => k.durum !== "bos");

  useEffect(() => {
    const c = onizleme.current;
    if (!c || !resim) return;
    const p = kirp(resim.width, resim.height, oran, kirpma);
    c.width = 900;
    c.height = Math.round(900 / oran);
    c.getContext("2d")!.drawImage(resim, p.x, p.y, p.en, p.boy, 0, 0, c.width, c.height);
  }, [resim, oran, kirpma, basladi]);

  // Üretilenler yalnızca bu sayfada durur; yanlışlıkla kapatılırsa ücret boşa gider.
  useEffect(() => {
    if (!basladi) return;
    const uyar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", uyar);
    return () => window.removeEventListener("beforeunload", uyar);
  }, [basladi]);

  const kareYaz = (i: number, kare: Kare) =>
    setKareler((liste) => {
      const eski = liste[i];
      if (eski.durum === "hazir") URL.revokeObjectURL(eski.url);
      return liste.with(i, kare);
    });

  /** Resim veya kırpma değişince eski görseller geçersizdir. */
  function sifirla() {
    if (hazirSayisi && !confirm("Hazırlanan görseller silinecek. Devam edilsin mi?")) return false;
    kareler.forEach((k) => k.durum === "hazir" && URL.revokeObjectURL(k.url));
    setKareler(bosKareler());
    setMesaj(null);
    return true;
  }

  async function tabloSec(girdi: HTMLInputElement) {
    const dosya = girdi.files?.[0];
    girdi.value = "";
    if (!dosya || !sifirla()) return;
    try {
      const g = await createImageBitmap(dosya);
      setResim(g);
      setSeriNo(enYakinSeri(g.width / g.height, seriler));
      setKirpma({ x: 0.5, y: 0.5, yakinlik: 1 });
      setModel(dosya.name.replace(/\.[^.]+$/, ""));
    } catch {
      setMesaj("Resim açılamadı; JPG veya PNG seçin.");
    }
  }

  function kirpilmis() {
    if (!resim || !parca) throw new Error("Önce tablo resmini seçin.");
    const desen = document.createElement("canvas");
    const olcek = Math.min(1, 3600 / parca.en);
    desen.width = Math.round(parca.en * olcek);
    desen.height = Math.round(parca.boy * olcek);
    const ctx = desen.getContext("2d")!;
    ctx.imageSmoothingQuality = "high";
    ctx.drawImage(resim, parca.x, parca.y, parca.en, parca.boy, 0, 0, desen.width, desen.height);
    return desen;
  }

  async function kareUret(i: number, desen: HTMLCanvasElement, kucuk: Blob, yeniden: boolean) {
    const { tur } = ISLER[i];
    kareYaz(i, { durum: "uretiliyor" });
    try {
      let blob: Blob;
      if (tur === "olcu") {
        const tuval = olcuGorseli(await kanepeliOda(yeniden), desen, olculer);
        setKanepeVar(true);
        if (!tuval) throw new Error("Kanepenin ölçüsü okunamadı; yeniden üretin.");
        blob = await jpg(tuval);
      } else {
        const form = new FormData();
        form.set("resim", kucuk, "tablo.jpg");
        form.set("tur", tur);
        form.set("seri", seri);
        const yanit = await fetch("/mockup/uret", { method: "POST", body: form });
        if (!yanit.ok) throw await hataOku(yanit);
        blob = await yanit.blob();
      }
      kareYaz(i, { durum: "hazir", blob, url: URL.createObjectURL(blob) });
      return true;
    } catch (hata) {
      kareYaz(i, { durum: "hata", mesaj: hata instanceof Error ? hata.message : "Üretilemedi." });
      return false;
    }
  }

  async function uret(sira: number[], yeniden = false) {
    setMesaj(null);
    const desen = kirpilmis();
    const kucuk = await kucult(desen);
    const kalan = [...sira];
    kalan.forEach((i) => kareYaz(i, { durum: "sirada" }));
    const isci = async () => {
      for (let i = kalan.shift(); i !== undefined; i = kalan.shift()) {
        if (await kareUret(i, desen, kucuk, yeniden)) continue;
        // Hata olursa sıradaki ücretli istekler başlatılmaz.
        kalan.splice(0).forEach((n) => kareYaz(n, { durum: "bos" }));
      }
    };
    await Promise.all([isci(), isci(), isci()]);
  }

  async function indir() {
    const dosyalar = await Promise.all(kareler.flatMap((k, i) => (k.durum === "hazir" ? [k.blob.arrayBuffer().then((b) => [`${kok}_${i + 1}.jpg`, new Uint8Array(b)] as const)] : [])));
    const url = URL.createObjectURL(new Blob([zipSync(Object.fromEntries(dosyalar), { level: 0 })], { type: "application/zip" }));
    const a = document.createElement("a");
    a.href = url;
    a.download = `${kok}.zip`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 10_000);
  }

  const eksikler = kareler.flatMap((k, i) => (k.durum === "hazir" ? [] : [i]));
  const ucret = (i: number, yeniden: boolean) => (ISLER[i].tur !== "olcu" ? FIYAT_2K : yeniden || !kanepeVar ? FIYAT_1K : 0);
  const toplam = eksikler.reduce((t, i) => t + ucret(i, false), 0);
  const kaydirici = (ad: string, anahtar: keyof typeof kirpma, min: number, max: number) => (
    <label className="block">{ad}
      <input type="range" min={min} max={max} step={0.01} value={kirpma[anahtar]} className="w-full" onChange={(e) => setKirpma({ ...kirpma, [anahtar]: Number(e.target.value) })} />
    </label>
  );

  return (
    <div className="mt-6 grid items-start gap-6 lg:grid-cols-[20rem_1fr]">
      <fieldset disabled={calisiyor} className="space-y-4 rounded-md border border-stone-200 bg-white p-4 text-sm">
        <label className="block font-medium">Tablo resmi
          <input type="file" accept="image/jpeg,image/png,image/webp" className="mt-1 block w-full font-normal" onChange={(e) => tabloSec(e.currentTarget)} />
        </label>
        <label className="block">Model kodu (dosya adlarında kullanılır)
          <input list="modeller" value={model} onChange={(e) => setModel(e.target.value)} className={alan} />
          <datalist id="modeller">{modeller.map((m) => <option key={m} value={m} />)}</datalist>
        </label>
        {resim && !basladi && (
          <details>
            <summary className="cursor-pointer text-stone-600">Kırpma ve seri ({seri})</summary>
            <div className="mt-3 space-y-3">
              <label className="block">Seri
                <select value={seriNo} onChange={(e) => setSeriNo(Number(e.target.value))} className={alan}>
                  {seriler.map((s, i) => <option key={s.ad} value={i}>{s.ad}</option>)}
                </select>
              </label>
              {kaydirici("Yakınlık", "yakinlik", 1, 3)}
              {kaydirici("Yatay konum", "x", 0, 1)}
              {kaydirici("Dikey konum", "y", 0, 1)}
            </div>
          </details>
        )}
        {parca && parca.en < 1200 && <p className="text-amber-700">Resmin çözünürlüğü düşük ({Math.round(parca.en)} × {Math.round(parca.boy)}); görseller bulanık olabilir.</p>}
        {!hazir && <p className="text-amber-700">GEMINI_API_KEY tanımlanmalı.</p>}
        {eksikler.length > 0 && (
          <>
            <button onClick={() => uret(eksikler)} disabled={!resim || !kok || !hazir} className="w-full rounded-md bg-stone-900 px-3 py-2 font-medium text-white hover:bg-stone-700 disabled:opacity-50">
              {calisiyor ? `Hazırlanıyor: ${hazirSayisi} / 8` : basladi ? `Eksik ${eksikler.length} görseli tamamla` : "8 görseli hazırla"}
            </button>
            {!calisiyor && <p className="text-stone-500">Yaklaşık {dolar(toplam)}.</p>}
          </>
        )}
        <button onClick={indir} disabled={hazirSayisi < 8 || !kok} className="w-full rounded-md border border-stone-300 px-3 py-2 font-medium hover:bg-stone-100 disabled:opacity-50">ZIP indir (8 görsel)</button>
        {mesaj && <p role="alert" className="text-red-700">{mesaj}</p>}
      </fieldset>
      {!basladi ? (
        resim ? <canvas ref={onizleme} aria-label="Kırpma önizlemesi" className="w-full max-w-xl rounded border border-stone-200" /> : <p className="text-sm text-stone-500">Resminiz burada görünür.</p>
      ) : (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3">
          {kareler.map((k, i) => (
            <section key={ISLER[i].tur} className="text-xs text-stone-600">
              {k.durum === "hazir" ? (
                <a href={k.url} target="_blank">
                  {/* eslint-disable-next-line @next/next/no-img-element -- tarayıcıdaki görsel */}
                  <img src={k.url} alt={ISLER[i].ad} className="aspect-[2/3] w-full rounded border border-stone-200" />
                </a>
              ) : (
                <div className={`flex aspect-[2/3] items-center justify-center rounded border border-stone-200 bg-stone-100 p-3 text-center ${k.durum === "uretiliyor" ? "animate-pulse" : ""} ${k.durum === "hata" ? "text-red-700" : ""}`}>
                  {k.durum === "uretiliyor" ? "Üretiliyor…" : k.durum === "sirada" ? "Sırada" : k.durum === "hata" ? k.mesaj : "Hazır değil"}
                </div>
              )}
              <div className="mt-1 flex items-center justify-between gap-2">
                <span>{i + 1}. {ISLER[i].ad}</span>
                {(k.durum === "hazir" || k.durum === "hata") && (
                  <button disabled={calisiyor} onClick={() => uret([i], true)} className="rounded border border-stone-300 px-2 py-1 hover:bg-stone-100 disabled:opacity-50">
                    Yeniden üret ({dolar(ucret(i, true))})
                  </button>
                )}
              </div>
            </section>
          ))}
        </div>
      )}
    </div>
  );
}
