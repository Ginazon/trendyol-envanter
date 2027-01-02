"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import { indir } from "@/lib/indir";
import { jpg } from "@/lib/mockup/ciz";
import { dosyaKoku } from "@/lib/mockup/yerlesim";
import { type Resim, sahneKur } from "@/lib/video/ciz";
import { videoYap } from "@/lib/video/disa-aktar";
import { BOY, EN } from "@/lib/video/kamera";
import { type Bolum, cumleler, EN_UZUN_CUMLE, type Kutu, kutuMu, type Senaryo, senaryoUyarilari, type Ses, sesUcreti, tahminiSure, type Tarz } from "@/lib/video/senaryo";
import { karistir, konusmaCoz, type Konusma, sesCoz } from "@/lib/video/ses";
import type { Oda } from "./studyo";

const MUZIKLER = [["/muzik/vivaldi-sonbahar.mp3", "Vivaldi, Sonbahar (neşeli)"], ["/muzik/vivaldi-kis.mp3", "Vivaldi, Kış (sıcak)"]] as const;
const TUR_NOTU = {
  bilgi: "Gerçek bilgi: araştırma notundaki kaynaklarla karşılaştırın.",
  masal: "Masal: uydurma bir öykü; gerçek bilgi gibi sunulmaz.",
  gozlem: "Gözlem: yalnızca resimde görünenler anlatılır.",
};
const alan = "mt-1 block w-full rounded border border-stone-300 bg-white px-2 py-1.5";
const ikincil = "rounded-md border border-stone-300 bg-white px-3 py-2 font-medium hover:bg-stone-100 disabled:opacity-50";
const birincil = "rounded-md bg-stone-900 px-4 py-2 font-medium text-white hover:bg-stone-700 disabled:opacity-50";
const ISCI = 3;
const BEKLEME_SN = 61;
const mesajOku = (e: unknown) => (e instanceof Error ? e.message : "Bir sorun oldu, tekrar deneyin.");
const sent = (d: number) => `${Math.max(1, Math.ceil(d * 100))} sent`;

/** Resmin üzerinde sürükleyerek kamera kutusu çizilir. */
function OdakResmi({ url, bolum, degistir }: { url: string; bolum: Bolum; degistir: (b: Bolum) => void }) {
  const [cizilen, setCizilen] = useState<{ x: number; y: number; x2: number; y2: number } | null>(null);
  const yer = (e: React.PointerEvent<HTMLDivElement>) => {
    const k = e.currentTarget.getBoundingClientRect();
    const sinir = (n: number) => Math.round(Math.min(1000, Math.max(0, n * 1000)));
    return [sinir((e.clientX - k.left) / k.width), sinir((e.clientY - k.top) / k.height)] as const;
  };
  const kutu = cizilen && ([Math.min(cizilen.y, cizilen.y2), Math.min(cizilen.x, cizilen.x2), Math.max(cizilen.y, cizilen.y2), Math.max(cizilen.x, cizilen.x2)] satisfies Kutu);
  const stil = ([ust, sol, alt, sag]: Kutu) => ({ top: `${ust / 10}%`, left: `${sol / 10}%`, width: `${(sag - sol) / 10}%`, height: `${(alt - ust) / 10}%` });
  return (
    <div className="relative w-full cursor-crosshair touch-none select-none"
      onPointerDown={(e) => {
        e.currentTarget.setPointerCapture(e.pointerId);
        const [x, y] = yer(e);
        setCizilen({ x, y, x2: x, y2: y });
      }}
      onPointerMove={(e) => {
        if (!cizilen) return;
        const [x2, y2] = yer(e);
        setCizilen({ ...cizilen, x2, y2 });
      }}
      onPointerCancel={() => setCizilen(null)}
      onPointerUp={() => {
        if (kutu && kutuMu(kutu) && kutu[2] - kutu[0] > 15 && kutu[3] - kutu[1] > 15 && bolum.odaklar.length < 4) degistir({ ...bolum, odaklar: [...bolum.odaklar, { kutu, isaretli: true }] });
        setCizilen(null);
      }}>
      {/* eslint-disable-next-line @next/next/no-img-element */}
      <img src={url} alt="Tablo" draggable={false} className="w-full rounded" />
      {bolum.odaklar.map((o, n) => <span key={n} className={`pointer-events-none absolute border-2 ${o.isaretli ? "border-amber-400" : "border-white"} shadow-[0_0_0_1px_rgba(0,0,0,.6)]`} style={stil(o.kutu)}><span className="absolute left-0 top-0 bg-black/70 px-1 text-xs text-white">{n + 1}</span></span>)}
      {kutu && <span className="pointer-events-none absolute border-2 border-dashed border-amber-400 bg-amber-300/20" style={stil(kutu)} />}
    </div>
  );
}

export function Surum({ tarz, model, marka, resim, resimUrl, odalar, senaryo, gorunur, degistir, yenidenYaz, mesgul }: {
  tarz: Tarz; model: string; marka: string; resim: Resim; resimUrl: string; odalar: Oda[]; senaryo: Senaryo; gorunur: boolean; degistir: (s: Senaryo) => void; yenidenYaz: () => void; mesgul: boolean;
}) {
  const [secili, setSecili] = useState(0);
  const [ses, setSes] = useState<Ses>(tarz === "merak" ? "kadin" : "erkek");
  const [muzik, setMuzik] = useState<string>(MUZIKLER[tarz === "merak" ? 0 : 1][0]);
  const [ozel, setOzel] = useState<File | null>(null);
  const [sesler, setSesler] = useState<Record<string, Konusma>>({});
  const [is, setIs] = useState<string | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const [oynuyor, setOynuyor] = useState(false);
  const [an, setAn] = useState(0);
  const [video, setVideo] = useState<{ url: string; blob: Blob; sahne: unknown; ses: string } | null>(null);
  const tuval = useRef<HTMLCanvasElement>(null);
  const calan = useRef<{ baglam: AudioContext; bas: number } | null>(null);
  const iptal = useRef<AbortController | null>(null);

  const metinler = useMemo(() => cumleler(senaryo), [senaryo]);
  const anahtar = (m: string) => `${ses}|${m.trim()}`;
  const eksik = [...new Set(metinler.filter((m) => !sesler[anahtar(m)]))];
  const tamam = eksik.length === 0;
  const sureAnahtari = metinler.map((m) => sesler[anahtar(m)]?.sure ?? tahminiSure(m)).join();
  const sahne = useMemo(() => sahneKur({ resim, odalar: odalar.map((o) => o.resim), senaryo, sureler: sureAnahtari.split(",").map(Number), tarz, marka }), [resim, odalar, senaryo, sureAnahtari, tarz, marka]);
  const sesSecimi = `${ses}|${muzik}|${ozel?.name ?? ""}`;
  const uyarilar = senaryoUyarilari(senaryo);
  const bolum = senaryo.bolumler[Math.min(secili, senaryo.bolumler.length - 1)];
  const gosterilen = Math.min(an, sahne.toplam - 0.05);

  useEffect(() => {
    const c = tuval.current?.getContext("2d");
    if (c && gorunur && !oynuyor) sahne.ciz(c, gosterilen);
  }, [sahne, gosterilen, gorunur, oynuyor]);

  const durdur = () => {
    void calan.current?.baglam.close();
    calan.current = null;
    setOynuyor(false);
  };
  useEffect(() => () => {
    void calan.current?.baglam.close();
    calan.current = null;
    iptal.current?.abort();
  }, []);

  const bolumDegistir = (b: Bolum) => degistir({ ...senaryo, bolumler: senaryo.bolumler.with(secili, b) });
  const odagaGit = (i: number) => {
    setSecili(i);
    const z = sahne.zamanlar.bolumler[i];
    if (!oynuyor) setAn(z.giris + (i ? (z.cikis - z.giris) * 0.6 : 2.5));
  };

  const muzikAl = async () => (muzik === "yok" ? null : muzik === "ozel" ? (ozel ? sesCoz(ozel) : null) : sesCoz(await (await fetch(muzik)).blob()));
  const karisim = async () => karistir(metinler.map((m) => sesler[anahtar(m)]), await muzikAl(), sahne.zamanlar);

  async function seslendir() {
    setHata(null);
    durdur();
    const sira = [...eksik];
    const toplam = sira.length;
    let biten = 0;
    let bekle: Promise<void> | null = null;
    const tek = async (metin: string): Promise<void> => {
      await bekle;
      const yanit = await fetch("/video/ses", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ metin, ses, tarz }) });
      if (yanit.status === 429) {
        setIs(`${biten}/${toplam} bölüm seslendirildi. Gemini dakikada en çok 10 ses üretiyor, bir dakika bekleniyor…`);
        bekle ??= new Promise((r) => setTimeout(r, BEKLEME_SN * 1000)).then(() => {
          bekle = null;
        });
        return tek(metin);
      }
      if (!yanit.ok) throw new Error((await yanit.json().catch(() => null))?.hata ?? "Sunucu yanıt vermedi, tekrar deneyin.");
      const k = await konusmaCoz(await yanit.blob());
      setSesler((s) => ({ ...s, [`${ses}|${metin.trim()}`]: k }));
      setIs(`${++biten}/${toplam} bölüm seslendirildi…`);
    };
    setIs("Seslendiriliyor…");
    const sonuc = await Promise.allSettled(Array.from({ length: ISCI }, async () => {
      for (let m = sira.shift(); m !== undefined; m = sira.shift()) await tek(m);
    }));
    const red = sonuc.find((s) => s.status === "rejected");
    if (red) setHata(`${mesajOku(red.reason)} Üretilen sesler duruyor, düğmeye yeniden basınca kalanlar üretilir.`);
    setIs(null);
  }

  async function oynat() {
    setHata(null);
    const baglam = new AudioContext();
    calan.current = { baglam, bas: 0 };
    setOynuyor(true);
    const bas = gosterilen >= sahne.toplam - 0.2 ? 0 : gosterilen;
    try {
      if (tamam) {
        const kaynak = baglam.createBufferSource();
        kaynak.buffer = await karisim();
        if (calan.current?.baglam !== baglam) return;
        kaynak.connect(baglam.destination);
        kaynak.start(0, bas);
      }
      const ilk = baglam.currentTime;
      const kare = () => {
        if (calan.current?.baglam !== baglam) return;
        const t = bas + baglam.currentTime - ilk;
        const c = tuval.current?.getContext("2d");
        if (t >= sahne.toplam || !c) {
          setAn(0);
          return durdur();
        }
        sahne.ciz(c, t);
        setAn(t);
        requestAnimationFrame(kare);
      };
      requestAnimationFrame(kare);
    } catch (e) {
      setHata(mesajOku(e));
      durdur();
    }
  }

  async function hazirla() {
    setHata(null);
    durdur();
    const denetci = new AbortController();
    iptal.current = denetci;
    setIs("Ses karıştırılıyor…");
    try {
      const blob = await videoYap(sahne, await karisim(), (y) => setIs(`Video hazırlanıyor: %${y}. Bu sekmeyi açık ve önde tutun.`), denetci.signal);
      if (video) URL.revokeObjectURL(video.url);
      setVideo({ url: URL.createObjectURL(blob), blob, sahne, ses: sesSecimi });
    } catch (e) {
      if (!denetci.signal.aborted) setHata(mesajOku(e));
    }
    iptal.current = null;
    setIs(null);
  }

  async function kapakIndir() {
    const c = document.createElement("canvas");
    c.width = EN;
    c.height = BOY;
    sahne.ciz(c.getContext("2d")!, Math.min(2.6, sahne.zamanlar.bolumler[0].cikis - 0.1));
    indir(await jpg(c), `${dosyaKoku(model)}-${tarz}-kapak.jpg`);
  }

  const kilit = is !== null || mesgul;
  const ucret = sesUcreti(eksik.reduce((t, m) => t + tahminiSure(m), 0));
  const eski = video !== null && (video.sahne !== sahne || video.ses !== sesSecimi);
  return (
    <div className="grid gap-6 lg:grid-cols-[1fr_280px]">
      <div className="space-y-4">
        <p className={senaryo.tur === "bilgi" ? "text-stone-600" : "text-amber-700"}>{TUR_NOTU[senaryo.tur]}</p>
        <fieldset disabled={kilit} className="space-y-4">
          <div className="rounded-md border border-stone-200 bg-white p-4">
            <p className="font-medium">Açılış kartonu</p>
            <div className="mt-1 grid gap-3 sm:grid-cols-3">
              {(["Üst satır", "Büyük yazı", "Alt satır"] as const).map((ad, i) => (
                <label key={ad} className="text-stone-600">{ad}<input value={senaryo.kanca[i]} maxLength={40} onChange={(e) => degistir({ ...senaryo, kanca: senaryo.kanca.with(i, e.target.value) as Senaryo["kanca"] })} className={alan} /></label>
              ))}
            </div>
          </div>
          <div className="grid gap-4 rounded-md border border-stone-200 bg-white p-4 md:grid-cols-[1fr_200px]">
            <ol className="space-y-2">
              {senaryo.bolumler.map((b, i) => (
                <li key={i} className={`rounded border p-2 ${i === secili ? "border-stone-900" : "border-stone-200"}`} onFocus={() => i !== secili && odagaGit(i)}>
                  <label className="text-stone-500">{i ? `${i + 1}. bölüm` : "Açılış cümlesi"}{b.odaklar.length > 0 && ` · ${b.odaklar.length} detay`}{b.etiket && ` · ${b.etiket}`}
                    <textarea value={b.metin} rows={2} maxLength={EN_UZUN_CUMLE} onChange={(e) => degistir({ ...senaryo, bolumler: senaryo.bolumler.with(i, { ...b, metin: e.target.value }) })} className={`${alan} text-stone-900`} />
                  </label>
                </li>
              ))}
              {([["odaMetni", "Odalar görünürken"], ["kapanis", "Kapanış çağrısı"]] as const).map(([k, ad]) => (
                <li key={k}><label className="text-stone-500">{ad}<textarea value={senaryo[k]} rows={2} maxLength={EN_UZUN_CUMLE} onChange={(e) => degistir({ ...senaryo, [k]: e.target.value })} className={`${alan} text-stone-900`} /></label></li>
              ))}
            </ol>
            <div className="space-y-2 self-start md:sticky md:top-4">
              <p className="text-stone-600">{secili ? `${secili + 1}. bölümde` : "Açılışta"} kameranın gideceği yer. Resmin üzerinde sürükleyerek kutu çizin; kutu yoksa tablonun bütünü görünür.</p>
              <OdakResmi url={resimUrl} bolum={bolum} degistir={bolumDegistir} />
              {bolum.odaklar.map((o, n) => (
                <div key={n} className="flex items-center justify-between gap-2">
                  <label className="flex items-center gap-1.5"><input type="checkbox" checked={o.isaretli} onChange={(e) => bolumDegistir({ ...bolum, odaklar: bolum.odaklar.with(n, { ...o, isaretli: e.target.checked }) })} /> {n + 1}. halka çiz</label>
                  <button type="button" onClick={() => bolumDegistir({ ...bolum, odaklar: bolum.odaklar.toSpliced(n, 1) })} className="underline">Sil</button>
                </div>
              ))}
              <label className="block text-stone-600">Üst etiket<input value={bolum.etiket} maxLength={20} onChange={(e) => bolumDegistir({ ...bolum, etiket: e.target.value.toLocaleUpperCase("tr") })} className={alan} /></label>
              {senaryo.bolumler.length > 3 && <button type="button" onClick={() => { degistir({ ...senaryo, bolumler: senaryo.bolumler.toSpliced(secili, 1) }); setSecili(Math.max(0, secili - 1)); }} className="text-red-700 underline">Bu bölümü sil</button>}
            </div>
          </div>
          <div className="grid gap-3 rounded-md border border-stone-200 bg-white p-4 sm:grid-cols-2">
            <label className="text-stone-600">Anlatıcı
              <select value={ses} onChange={(e) => { durdur(); setSes(e.target.value as Ses); }} className={alan}><option value="kadin">Kadın</option><option value="erkek">Erkek</option></select>
            </label>
            <label className="text-stone-600">Müzik
              <select value={muzik} onChange={(e) => { durdur(); setMuzik(e.target.value); }} className={alan}>
                {MUZIKLER.map(([yol, ad]) => <option key={yol} value={yol}>{ad}</option>)}
                <option value="ozel">Bilgisayarımdan seçeceğim</option>
                <option value="yok">Müziksiz</option>
              </select>
            </label>
            {muzik === "ozel" && <label className="text-stone-600 sm:col-span-2">Müzik dosyası (ticari kullanımı serbest olmalı)<input type="file" accept="audio/*" onChange={(e) => { durdur(); setOzel(e.target.files?.[0] ?? null); }} className={alan} /></label>}
          </div>
          <label className="block text-stone-600">Instagram açıklaması
            <textarea value={senaryo.gonderi} rows={4} onChange={(e) => degistir({ ...senaryo, gonderi: e.target.value })} className={`${alan} text-stone-900`} />
          </label>
        </fieldset>
        {uyarilar.length > 0 && <p className="text-amber-700">Kontrol edin: {uyarilar.join("; ")}.</p>}
      </div>

      <div className="space-y-3 self-start lg:sticky lg:top-4">
        <canvas ref={tuval} width={EN} height={BOY} className="w-full rounded-md bg-stone-900" />
        <input type="range" aria-label="Videodaki an" min={0} max={sahne.toplam - 0.05} step={0.05} value={gosterilen} disabled={kilit} onChange={(e) => { durdur(); setAn(Number(e.target.value)); }} className="w-full" />
        <div className="flex items-center justify-between gap-2">
          <button disabled={kilit} onClick={() => (oynuyor ? durdur() : void oynat())} className={ikincil}>{oynuyor ? "Durdur" : tamam ? "Önizle" : "Sessiz önizle"}</button>
          <span className="text-stone-600">{Math.floor(gosterilen)} / {tamam ? "" : "yaklaşık "}{Math.round(sahne.toplam)} sn</span>
        </div>
        {!tamam ? (
          <button disabled={kilit || metinler.some((m) => !m.trim())} onClick={() => void seslendir()} className={`${birincil} w-full`}>Metni onayla ve seslendir ({eksik.length} bölüm, yaklaşık {sent(ucret)})</button>
        ) : (
          <button disabled={kilit || (muzik === "ozel" && !ozel)} onClick={() => void hazirla()} className={`${birincil} w-full`}>{video ? "Videoyu yeniden hazırla" : "Videoyu hazırla"}</button>
        )}
        {is && <p role="status" className="text-stone-600">{is}{is.startsWith("Video") && <button onClick={() => iptal.current?.abort()} className="ml-2 underline">İptal</button>}</p>}
        {hata && <p role="alert" className="text-red-700">{hata}</p>}
        {video && !is && (
          <div className="space-y-2 rounded-md border border-stone-200 bg-white p-3">
            {eski && <p className="text-amber-700">Video hazırlandıktan sonra değişiklik yaptınız; yeniden hazırlayın.</p>}
            <button onClick={() => indir(video.blob, `${dosyaKoku(model)}-${tarz}-${ses}.mp4`)} className={`${ikincil} w-full`}>Videoyu indir ({Math.round(video.blob.size / 1e6)} MB)</button>
            <button onClick={() => void kapakIndir()} className={`${ikincil} w-full`}>Kapağı indir</button>
            <button onClick={() => void navigator.clipboard.writeText(senaryo.gonderi)} className={`${ikincil} w-full`}>Açıklamayı kopyala</button>
          </div>
        )}
        <button disabled={kilit} onClick={yenidenYaz} className="text-stone-600 underline disabled:opacity-50">Bu anlatımı baştan yaz</button>
      </div>
    </div>
  );
}
