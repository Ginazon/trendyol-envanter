"use client";

import { zipSync } from "fflate";
import { useEffect, useRef, useState } from "react";
import type { Tur } from "@/lib/gemini/odalar";
import { aydinlat, jpg, kucult, olcuGorseli, urldenGorsel } from "@/lib/mockup/ciz";
import { dosyaKoku, EN_UZUN_MODEL, enYakinSeri, gamma, kareyeYakin, kesilenYuzde, kirp, type Kirpma, modelOner, type Olcu, yonlu } from "@/lib/mockup/yerlesim";

type Kare = { durum: "bos" | "sirada" | "uretiliyor" } | { durum: "hazir"; url: string; blob: Blob } | { durum: "hata"; mesaj: string };
type Seri = { ad: string; olculer: Olcu[] };
/** Büyük resimler bellekte açık tutulmaz: dosya saklanır, ekranda küçük önizleme kullanılır. */
type Tablo = { id: string; dosya: File; en: number; boy: number; onizleme: ImageBitmap; model: string; seriNo: number; dikey: boolean; kirpma: Kirpma; aydinlik: number; kareler: Kare[] };
type Is = { tablo: Tablo; no: number; yeniden: boolean };
type Hazirlik = Promise<{ desen: HTMLCanvasElement; kucuk: Blob }>;

const ISLER: { ad: string; tur: Tur | "olcu" }[] = [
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
const ISCI = 3;
const HATA_SINIRI = 3;
/** Uzun kenarı bundan kısa örnekte desen mockupta belirgin bulanıklaşır. */
const EN_AZ_PIKSEL = 1000;
const dolar = (n: number) => `${n.toLocaleString("tr-TR", { minimumFractionDigits: 2, maximumFractionDigits: 2 })} $`;
const alan = "mt-1 block w-full rounded border border-stone-300 bg-white px-2 py-1.5";
const ikincil = "rounded-md border border-stone-300 px-3 py-2 font-medium hover:bg-stone-100 disabled:opacity-50";

const orani = ({ olculer }: Seri, dikey: boolean) => {
  const { en, yukseklik } = yonlu(olculer[0], dikey);
  return en / yukseklik;
};
const basladi = (t: Tablo) => t.kareler.some((k) => k.durum !== "bos");
const tamam = (t: Tablo) => t.kareler.every((k) => k.durum === "hazir");
const eksikler = (t: Tablo) => t.kareler.flatMap((k, i) => (k.durum === "bos" || k.durum === "hata" ? [i] : []));

async function hataOku(yanit: Response) {
  const veri = await yanit.json().catch(() => null);
  return new Error(veri?.hata ?? "Sunucu yanıt vermedi, tekrar deneyin.");
}

async function kanepeliOda(yeni: boolean) {
  const yanit = await fetch("/mockup/kanepe", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ yeni }) });
  if (!yanit.ok) throw await hataOku(yanit);
  return urldenGorsel((await yanit.json()).url);
}

async function tabloAc(dosya: File, seriler: Seri[]): Promise<Tablo> {
  const g = await createImageBitmap(dosya);
  const onizleme = await createImageBitmap(g, { resizeWidth: Math.min(900, g.width), resizeQuality: "high" });
  const { width: en, height: boy } = g;
  g.close();
  return {
    id: crypto.randomUUID(), dosya, en, boy, onizleme,
    model: modelOner(dosya.name),
    seriNo: enYakinSeri(en / boy, seriler),
    dikey: boy > en,
    kirpma: { x: 0.5, y: 0.5, yakinlik: 1 },
    aydinlik: 0,
    kareler: ISLER.map(() => ({ durum: "bos" })),
  };
}

async function hazirla(t: Tablo, oran: number): Hazirlik {
  const g = await createImageBitmap(t.dosya);
  const p = kirp(g.width, g.height, oran, t.kirpma);
  const olcek = Math.min(1, 3600 / p.en);
  const desen = document.createElement("canvas");
  desen.width = Math.round(p.en * olcek);
  desen.height = Math.round(p.boy * olcek);
  const ctx = desen.getContext("2d")!;
  ctx.imageSmoothingQuality = "high";
  ctx.drawImage(g, p.x, p.y, p.en, p.boy, 0, 0, desen.width, desen.height);
  aydinlat(ctx, t.aydinlik);
  g.close();
  return { desen, kucuk: await kucult(desen) };
}

async function zipIndir(tablolar: Tablo[], ad: string) {
  const dosyalar = await Promise.all(
    tablolar.flatMap((t) => t.kareler.flatMap((k, i) => (k.durum === "hazir" ? [k.blob.arrayBuffer().then((b) => [`${dosyaKoku(t.model)}_${i + 1}.jpg`, new Uint8Array(b)] as const)] : []))),
  );
  const url = URL.createObjectURL(new Blob([zipSync(Object.fromEntries(dosyalar), { level: 0 })], { type: "application/zip" }));
  const a = document.createElement("a");
  a.href = url;
  a.download = `${ad}.zip`;
  a.click();
  setTimeout(() => URL.revokeObjectURL(url), 10_000);
}

export function Studyo({ seriler, modeller, kanepeVar: ilkKanepe, hazir }: { seriler: Seri[]; modeller: string[]; kanepeVar: boolean; hazir: boolean }) {
  const [tablolar, setTablolar] = useState<Tablo[]>([]);
  const [kanepeVar, setKanepeVar] = useState(ilkKanepe);
  const [mesaj, setMesaj] = useState<string | null>(null);
  const kuyruk = useRef<Is[]>([]);
  const isciSayisi = useRef(0);
  const ardArdaHata = useRef(0);
  const hazirliklar = useRef(new Map<string, Hazirlik>());
  // Tek kanepeli oda bütün tasarımlarda ortaktır; aynı anda iki kez üretilip ücret yazmasın.
  const kanepe = useRef<Promise<ImageBitmap> | null>(null);

  const kokler = tablolar.map((t) => dosyaKoku(t.model));
  const uzun = kokler.find((k) => k.length > EN_UZUN_MODEL);
  const adHatasi = kokler.some((k) => !k) ? "Her tasarımın model kodu olmalı." : uzun ? `Model kodu çok uzun: ${uzun} (${uzun.length}). En çok ${EN_UZUN_MODEL} karakter olmalı; Trendyol 40 karakterden uzun dosya adını kabul etmiyor.` : new Set(kokler).size < kokler.length ? "İki tasarımın model kodu aynı; dosya adları karışmasın diye birini değiştirin." : null;
  const calisiyor = tablolar.some((t) => t.kareler.some((k) => k.durum === "sirada" || k.durum === "uretiliyor"));
  const hazirSayisi = tablolar.reduce((n, t) => n + t.kareler.filter((k) => k.durum === "hazir").length, 0);
  const tamamlar = tablolar.filter(tamam);
  const kalanlar = tablolar.flatMap((t) => eksikler(t).map((no): Is => ({ tablo: t, no, yeniden: false })));
  const olcuUcreti = !kanepeVar && kalanlar.some((k) => ISLER[k.no].tur === "olcu") ? FIYAT_1K : 0;
  const toplam = kalanlar.filter((k) => ISLER[k.no].tur !== "olcu").length * FIYAT_2K + olcuUcreti;
  const gorselVar = tablolar.some(basladi);

  // Üretilenler yalnızca bu sayfada durur; yanlışlıkla kapatılırsa ücret boşa gider.
  useEffect(() => {
    if (!gorselVar) return;
    const uyar = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", uyar);
    return () => window.removeEventListener("beforeunload", uyar);
  }, [gorselVar]);

  const degistir = (id: string, yama: Partial<Tablo>) => setTablolar((liste) => liste.map((t) => (t.id === id ? { ...t, ...yama } : t)));
  const kareYaz = (id: string, no: number, kare: Kare) =>
    setTablolar((liste) => liste.map((t) => (t.id === id ? { ...t, kareler: t.kareler.with(no, kare) } : t)));

  async function resimSec(girdi: HTMLInputElement) {
    const dosyalar = [...(girdi.files ?? [])];
    girdi.value = "";
    setMesaj(null);
    const acilmayan: string[] = [];
    // Sırayla açılır: büyük resimler aynı anda belleği doldurmasın.
    for (const dosya of dosyalar) {
      try {
        const tablo = await tabloAc(dosya, seriler);
        setTablolar((liste) => [...liste, tablo]);
      } catch {
        acilmayan.push(dosya.name);
      }
    }
    if (acilmayan.length) setMesaj(`Açılamadı, JPG veya PNG seçin: ${acilmayan.join(", ")}`);
  }

  function kaldir(t: Tablo) {
    if (basladi(t) && !confirm(`${t.model}: hazırlanan görseller silinecek. Devam edilsin mi?`)) return;
    t.kareler.forEach((k) => k.durum === "hazir" && URL.revokeObjectURL(k.url));
    setTablolar((liste) => liste.filter((x) => x.id !== t.id));
  }

  function hazirlikAl(t: Tablo) {
    let h = hazirliklar.current.get(t.id);
    if (!h) hazirliklar.current.set(t.id, (h = hazirla(t, orani(seriler[t.seriNo], t.dikey))));
    return h;
  }

  async function kanepeAl(yeni: boolean) {
    if (yeni || !kanepe.current) kanepe.current = kanepeliOda(yeni);
    const istek = kanepe.current;
    try {
      return await istek;
    } catch (hata) {
      if (kanepe.current === istek) kanepe.current = null;
      throw hata;
    }
  }

  async function kareUret({ tablo: t, no, yeniden }: Is) {
    const { tur } = ISLER[no];
    const seri = seriler[t.seriNo];
    kareYaz(t.id, no, { durum: "uretiliyor" });
    try {
      const { desen, kucuk } = await hazirlikAl(t);
      let blob: Blob;
      if (tur === "olcu") {
        const tuval = olcuGorseli(await kanepeAl(yeniden), desen, seri.olculer.map((o) => yonlu(o, t.dikey)));
        setKanepeVar(true);
        if (!tuval) throw new Error("Kanepenin ölçüsü okunamadı; yeniden üretin.");
        blob = await jpg(tuval);
      } else {
        const form = new FormData();
        form.set("resim", kucuk, "tablo.jpg");
        form.set("tur", tur);
        form.set("seri", seri.ad);
        form.set("yon", t.dikey ? "dikey" : "yatay");
        const yanit = await fetch("/mockup/uret", { method: "POST", body: form });
        if (!yanit.ok) throw await hataOku(yanit);
        blob = await yanit.blob();
      }
      kareYaz(t.id, no, { durum: "hazir", blob, url: URL.createObjectURL(blob) });
      return true;
    } catch (hata) {
      kareYaz(t.id, no, { durum: "hata", mesaj: hata instanceof Error ? hata.message : "Üretilemedi." });
      return false;
    }
  }

  const kuyruguBosalt = () => kuyruk.current.splice(0).forEach((i) => kareYaz(i.tablo.id, i.no, { durum: "bos" }));

  async function isci() {
    isciSayisi.current++;
    for (let is = kuyruk.current.shift(); is; is = kuyruk.current.shift()) {
      const oldu = await kareUret(is);
      const { id } = is.tablo;
      if (!kuyruk.current.some((k) => k.tablo.id === id)) hazirliklar.current.delete(id);
      ardArdaHata.current = oldu ? 0 : ardArdaHata.current + 1;
      if (ardArdaHata.current >= HATA_SINIRI && kuyruk.current.length) {
        // Bakiye veya anahtar sorunu olabilir; kalan ücretli istekler başlatılmaz.
        kuyruguBosalt();
        setMesaj(`Art arda ${HATA_SINIRI} hata oldu, üretim durduruldu. Sorunu giderip kalanları tamamlayın.`);
      }
    }
    isciSayisi.current--;
  }

  function sirayaAl(isler: Is[]) {
    setMesaj(null);
    ardArdaHata.current = 0;
    for (const { tablo, no } of isler) {
      const eski = tablo.kareler[no];
      if (eski.durum === "hazir") URL.revokeObjectURL(eski.url);
      kareYaz(tablo.id, no, { durum: "sirada" });
    }
    kuyruk.current.push(...isler);
    for (let n = Math.min(ISCI - isciSayisi.current, isler.length); n > 0; n--) void isci();
  }

  function hepsiniUret() {
    const adet = new Set(kalanlar.map((k) => k.tablo.id)).size;
    if (adet > 1 && !confirm(`${adet} tasarım, ${kalanlar.length} görsel, yaklaşık ${dolar(toplam)}. Üretim başlasın mı?`)) return;
    sirayaAl(kalanlar);
  }

  return (
    <div className="mt-6 grid items-start gap-6 lg:grid-cols-[17rem_1fr]">
      <div className="space-y-4 rounded-md border border-stone-200 bg-white p-4 text-sm lg:sticky lg:top-4">
        <label className="block font-medium">Tablo resimleri
          <input type="file" multiple accept="image/jpeg,image/png,image/webp" className="mt-1 block w-full font-normal" onChange={(e) => resimSec(e.currentTarget)} />
        </label>
        <p className="text-stone-500">Birden çok resim seçebilirsiniz. Dosya adı model kodu olur.</p>
        {!hazir && <p className="text-amber-700">GEMINI_API_KEY tanımlanmalı.</p>}
        {tablolar.length > 0 && <p>{tablolar.length} tasarım, {hazirSayisi} / {tablolar.length * 8} görsel hazır</p>}
        {kalanlar.length > 0 && (
          <div>
            <button onClick={hepsiniUret} disabled={!hazir || adHatasi !== null} className="w-full rounded-md bg-stone-900 px-3 py-2 font-medium text-white hover:bg-stone-700 disabled:opacity-50">
              {gorselVar ? `Eksik ${kalanlar.length} görseli hazırla` : `${kalanlar.length} görseli hazırla`}
            </button>
            <p className="mt-1 text-stone-500">Yaklaşık {dolar(toplam)}.</p>
          </div>
        )}
        {calisiyor && <button onClick={kuyruguBosalt} className={`w-full ${ikincil}`}>Durdur (başlayanlar tamamlanır)</button>}
        {tamamlar.length > 1 && (
          <button onClick={() => zipIndir(tamamlar, "mockuplar")} disabled={adHatasi !== null} className={`w-full ${ikincil}`}>Tamamlanan {tamamlar.length} tasarımı indir</button>
        )}
        {adHatasi && <p className="text-amber-700">{adHatasi}</p>}
        {mesaj && <p role="alert" className="text-red-700">{mesaj}</p>}
        <datalist id="modeller">{modeller.map((m) => <option key={m} value={m} />)}</datalist>
      </div>
      <div className="space-y-6">
        {!tablolar.length && <p className="text-sm text-stone-500">Seçtiğiniz resimler burada görünür.</p>}
        {tablolar.map((t) => (
          <TabloKarti
            key={t.id} tablo={t} seriler={seriler} hazir={hazir} kayitli={modeller.some((m) => dosyaKoku(m) === dosyaKoku(t.model))}
            degistir={(yama) => degistir(t.id, yama)}
            kaldir={() => kaldir(t)}
            uret={(no) => sirayaAl([{ tablo: t, no, yeniden: true }])}
            indir={() => zipIndir([t], dosyaKoku(t.model))}
          />
        ))}
      </div>
    </div>
  );
}

function TabloKarti({ tablo: t, seriler, hazir, kayitli, degistir, kaldir, uret, indir }: {
  tablo: Tablo; seriler: Seri[]; hazir: boolean; kayitli: boolean;
  degistir: (yama: Partial<Tablo>) => void; kaldir: () => void; uret: (no: number) => void; indir: () => void;
}) {
  const tuval = useRef<HTMLCanvasElement>(null);
  const oran = orani(seriler[t.seriNo], t.dikey);
  const parca = kirp(t.en, t.boy, oran, t.kirpma);
  const kesilen = kesilenYuzde(t.en, t.boy, oran, t.kirpma);
  const secim = seriler[t.seriNo];
  const kodUygun = Boolean(dosyaKoku(t.model)) && dosyaKoku(t.model).length <= EN_UZUN_MODEL;
  const basladiMi = basladi(t);
  const mesgul = t.kareler.some((k) => k.durum === "sirada" || k.durum === "uretiliyor");

  useEffect(() => {
    const c = tuval.current;
    if (!c) return;
    const p = kirp(t.onizleme.width, t.onizleme.height, oran, t.kirpma);
    c.width = 900;
    c.height = Math.round(900 / oran);
    const ctx = c.getContext("2d", { willReadFrequently: true })!;
    ctx.drawImage(t.onizleme, p.x, p.y, p.en, p.boy, 0, 0, c.width, c.height);
    aydinlat(ctx, t.aydinlik);
  }, [t.onizleme, t.kirpma, t.aydinlik, oran]);

  const kaydirici = (ad: string, anahtar: keyof Kirpma, min: number, max: number) => (
    <label className="block">{ad}
      <input type="range" min={min} max={max} step={0.01} value={t.kirpma[anahtar]} className="w-full" onChange={(e) => degistir({ kirpma: { ...t.kirpma, [anahtar]: Number(e.target.value) } })} />
    </label>
  );

  return (
    <section className="rounded-md border border-stone-200 bg-white p-4 text-sm">
      <div className="flex flex-wrap items-start gap-4">
        <canvas ref={tuval} aria-label={`${t.model} önizlemesi`} className={`${t.dikey ? "w-28" : "w-40"} rounded border border-stone-200`} />
        <div className="min-w-48 flex-1 space-y-3">
          <label className="block">Model kodu (dosya adlarında kullanılır)
            <input list="modeller" value={t.model} onChange={(e) => degistir({ model: e.target.value })} className={alan} />
          </label>
          <div>
            <p><b>{secim.ad} serisi, {t.dikey ? "dikey" : "yatay"}</b>{kesilen > 0 ? `; resmin %${kesilen} kadarı kesilir.` : "; resim kesilmeden sığar."}</p>
            <p className="text-stone-500">Ölçüler: {secim.olculer.map((o) => yonlu(o, t.dikey)).map((o) => `${o.yukseklik}×${o.en}`).join(", ")}</p>
          </div>
          <div>
            <label className="block">Aydınlatma: {t.aydinlik ? `%${t.aydinlik} (gamma ${gamma(t.aydinlik).toLocaleString("tr-TR", { minimumFractionDigits: 2 })})` : "kapalı"}
              <input type="range" min={0} max={100} step={5} value={t.aydinlik} disabled={mesgul} className="block w-full max-w-sm disabled:opacity-50" onChange={(e) => degistir({ aydinlik: Number(e.target.value) })} />
            </label>
            {t.aydinlik > 0 && <p className="text-stone-500">Mockuplar aydınlatılmış resimle hazırlanır. Satılınca baskı dosyasını da bu kadar aydınlatın.</p>}
            {basladiMi && !mesgul && <p className="text-stone-500">Aydınlatmayı değiştirirseniz yalnızca yeniden üreteceğiniz görsellere uygulanır.</p>}
          </div>
          {!basladiMi && kareyeYakin(t.en, t.boy) && <p className="text-amber-700">Resim kareye yakın; yatay mı dikey mi olacağını siz seçin.</p>}
          {!basladiMi && kesilen > 10 && <p className="text-amber-700">Kesilen kısım fazla; önizlemede önemli bir yer dışarıda kalıyorsa kırpmayı ayarlayın.</p>}
          {kayitli ? <p className="text-stone-500">Bu model kodu sistemde kayıtlı.</p> : kodUygun && (
            // Yeni sekme: hazırlanan görseller yalnızca bu sayfada durur.
            <a href={`/yeni?${new URLSearchParams({ model: t.model, seri: secim.ad, yon: t.dikey ? "dikey" : "yatay" })}`} target="_blank" className="inline-block underline">Bu seçimle yeni ürün ekle</a>
          )}
          {!basladiMi && (
            <details open={kesilen > 10 || kareyeYakin(t.en, t.boy)}>
              <summary className="cursor-pointer text-stone-600">Seriyi, yönü veya kırpmayı değiştir</summary>
              <div className="mt-3 space-y-3">
                <label className="block">Seri
                  <select value={t.seriNo} onChange={(e) => degistir({ seriNo: Number(e.target.value) })} className={alan}>
                    {seriler.map((s, i) => <option key={s.ad} value={i}>{s.ad} (%{kesilenYuzde(t.en, t.boy, orani(s, t.dikey))} kesilir)</option>)}
                  </select>
                </label>
                <label className="block">Yön
                  <select value={t.dikey ? "dikey" : "yatay"} onChange={(e) => degistir({ dikey: e.target.value === "dikey" })} className={alan}>
                    <option value="yatay">Yatay</option>
                    <option value="dikey">Dikey</option>
                  </select>
                </label>
                {kaydirici("Yakınlık", "yakinlik", 1, 3)}
                {kaydirici("Yatay konum", "x", 0, 1)}
                {kaydirici("Dikey konum", "y", 0, 1)}
              </div>
            </details>
          )}
          {Math.max(parca.en, parca.boy) < EN_AZ_PIKSEL && <p className="text-amber-700">Resim mockup için küçük ({Math.round(parca.en)} × {Math.round(parca.boy)}); görseller bulanık olabilir. Uzun kenarı en az {EN_AZ_PIKSEL} piksel olsun.</p>}
        </div>
        <div className="flex gap-2">
          <button onClick={indir} disabled={!tamam(t) || !kodUygun} className={ikincil}>ZIP indir</button>
          <button onClick={kaldir} disabled={mesgul} className={ikincil}>Kaldır</button>
        </div>
      </div>
      {basladiMi && (
        <div className="mt-4 grid grid-cols-2 gap-4 sm:grid-cols-4">
          {t.kareler.map((k, i) => (
            <div key={ISLER[i].tur} className="text-xs text-stone-600">
              {k.durum === "hazir" ? (
                <a href={k.url} target="_blank">
                  {/* eslint-disable-next-line @next/next/no-img-element -- tarayıcıdaki görsel */}
                  <img src={k.url} alt={`${t.model}: ${ISLER[i].ad}`} className="aspect-[2/3] w-full rounded border border-stone-200" />
                </a>
              ) : (
                <div className={`flex aspect-[2/3] items-center justify-center rounded border border-stone-200 bg-stone-100 p-3 text-center ${k.durum === "uretiliyor" ? "animate-pulse" : ""} ${k.durum === "hata" ? "text-red-700" : ""}`}>
                  {k.durum === "uretiliyor" ? "Üretiliyor…" : k.durum === "sirada" ? "Sırada" : k.durum === "hata" ? k.mesaj : "Hazır değil"}
                </div>
              )}
              <p className="mt-1">{i + 1}. {ISLER[i].ad}</p>
              {(k.durum === "hazir" || k.durum === "hata") && (
                <button disabled={!hazir} onClick={() => uret(i)} className="mt-1 rounded border border-stone-300 px-2 py-1 hover:bg-stone-100 disabled:opacity-50">
                  Yeniden üret ({dolar(ISLER[i].tur === "olcu" ? FIYAT_1K : FIYAT_2K)})
                </button>
              )}
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
