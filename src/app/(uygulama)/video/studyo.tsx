"use client";

import { useEffect, useState } from "react";
import { gonder } from "@/lib/indir";
import { kucult, urldenGorsel } from "@/lib/mockup/ciz";
import { type Resim, resimAc } from "@/lib/video/ciz";
import { BILINMIYOR, type Kaynak, type Senaryo, type Tarz, TARZLAR } from "@/lib/video/senaryo";
import { Kolaj } from "./kolaj";
import { Surum } from "./surum";

type Urun = { model: string; ad: string; gorseller: string[] };
type Arastirma = { metin: string; kaynaklar: Kaynak[] };
type Taslak = { senaryolar: Partial<Record<Tarz, Senaryo>>; arastirma: Arastirma | null };
export type Oda = { ad: string; resim: ImageBitmap };

const alan = "mt-1 block w-full rounded border border-stone-300 bg-white px-2 py-1.5";
const tarzlar = Object.keys(TARZLAR) as Tarz[];
const BOS: Taslak = { senaryolar: {}, arastirma: null };
/** Görsel sırası bellidir: salon, antre ve ikinci salon açık tonlu ve tabloyu en iyi gösterenlerdir. */
const VARSAYILAN_ODALAR = [0, 5, 6];
const anahtar = (model: string) => `video-taslak:${model}`;
const mesajOku = (e: unknown) => (e instanceof Error ? e.message : "Bir sorun oldu, tekrar deneyin.");

/** Yazılan metin sayfa yenilenince kaybolmasın diye bu tarayıcıda tutulur. */
function taslakOku(model: string): Taslak {
  try {
    const t = JSON.parse(localStorage.getItem(anahtar(model)) ?? "null");
    return t?.senaryolar ? t : BOS;
  } catch {
    return BOS;
  }
}

export function VideoStudyosu({ urunler, marka, hazir }: { urunler: Urun[]; marka: string; hazir: boolean }) {
  const [model, setModel] = useState("");
  const [resim, setResim] = useState<(Resim & { kucuk: Blob; url: string }) | null>(null);
  const [not, setNot] = useState("");
  const [masal, setMasal] = useState(false);
  const [taslak, setTaslak] = useState<Taslak>(BOS);
  const [secili, setSecili] = useState<Tarz>("merak");
  const [odaNo, setOdaNo] = useState<number[]>([]);
  const [odalar, setOdalar] = useState<Oda[]>([]);
  const [durum, setDurum] = useState<string | null>(null);
  const [hata, setHata] = useState<string | null>(null);
  const urun = urunler.find((u) => u.model === model);

  useEffect(() => {
    if (!urun) return;
    let gecerli = true;
    Promise.all(odaNo.map(async (n) => ({ ad: `${n + 1}. görsel`, resim: await urldenGorsel(urun.gorseller[n]) }))).then(
      (o) => gecerli && setOdalar(o),
      () => gecerli && setHata("Oda görselleri indirilemedi; seçimi değiştirin veya sayfayı yenileyin."),
    );
    return () => {
      gecerli = false;
    };
  }, [urun, odaNo]);

  function urunSec(yeni: string) {
    const u = urunler.find((x) => x.model === yeni);
    setModel(yeni);
    setTaslak(yeni ? taslakOku(yeni) : BOS);
    setOdalar([]);
    setOdaNo(VARSAYILAN_ODALAR.filter((n) => u?.gorseller[n]));
    setHata(null);
  }

  function taslakYaz(yeni: Taslak) {
    setTaslak(yeni);
    try {
      localStorage.setItem(anahtar(model), JSON.stringify(yeni));
    } catch {
      // Tarayıcı deposu kapalıysa metin yalnızca bu sayfada kalır.
    }
  }

  async function resimSec(dosya: File | undefined) {
    if (!dosya) return;
    setHata(null);
    setDurum("Resim açılıyor…");
    try {
      const r = await resimAc(dosya);
      const c = document.createElement("canvas");
      c.width = r.yari.width;
      c.height = r.yari.height;
      c.getContext("2d")!.drawImage(r.yari, 0, 0);
      const kucuk = await kucult(c, 1400);
      if (resim) URL.revokeObjectURL(resim.url);
      setResim({ ...r, kucuk, url: URL.createObjectURL(kucuk) });
    } catch {
      setHata("Resim açılamadı; JPG veya PNG seçin.");
    }
    setDurum(null);
  }

  async function yaz(hangileri: Tarz[]) {
    if (!resim || !urun) return;
    setHata(null);
    const form = (ek: Record<string, string>) => {
      const f = new FormData();
      f.set("resim", resim.kucuk, "tablo.jpg");
      for (const [k, v] of Object.entries({ ad: urun.ad, not, ...ek })) f.set(k, v);
      return f;
    };
    try {
      let arastirma = taslak.arastirma;
      if (!masal && (!arastirma || hangileri.length > 1)) {
        setDurum("Eser kaynaklarda araştırılıyor…");
        arastirma = await (await gonder("/video/arastir", form({}))).json();
      }
      setDurum("Anlatım yazılıyor…");
      const sonuclar = await Promise.allSettled(hangileri.map(async (tarz) => [tarz, await (await gonder("/video/senaryo", form({ tarz, masal: masal ? "1" : "", arastirma: masal ? "" : (arastirma?.metin ?? "") }))).json()] as const));
      const gelen = sonuclar.flatMap((s) => (s.status === "fulfilled" ? [s.value] : []));
      if (gelen.length) taslakYaz({ arastirma: masal ? null : arastirma, senaryolar: { ...taslak.senaryolar, ...Object.fromEntries(gelen) } });
      const red = sonuclar.find((s) => s.status === "rejected");
      if (red) setHata(mesajOku(red.reason));
    } catch (e) {
      setHata(mesajOku(e));
    }
    setDurum(null);
  }

  const varMi = tarzlar.some((t) => taslak.senaryolar[t]);
  const bilinmiyor = taslak.arastirma?.metin.includes(BILINMIYOR);
  const yazdir = (hangileri: Tarz[]) => {
    if (hangileri.some((t) => taslak.senaryolar[t]) && !confirm("Mevcut metnin yerine yenisi yazılacak, düzeltmeleriniz silinir. Devam edilsin mi?")) return;
    void yaz(hangileri);
  };

  return (
    <div className="mt-6 space-y-6 text-sm">
      {!hazir && <p role="alert" className="text-red-700">GEMINI_API_KEY tanımlı değil; metin ve ses üretilemez.</p>}
      <section className="space-y-4 rounded-md border border-stone-200 bg-white p-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <label className="text-stone-600">Ürün
            <select value={model} onChange={(e) => urunSec(e.target.value)} className={alan}>
              <option value="">Seçin</option>
              {urunler.map((u) => <option key={u.model} value={u.model}>{u.model} · {u.ad}</option>)}
            </select>
          </label>
          <label className="text-stone-600">Tablonun büyük resmi
            <input type="file" accept="image/jpeg,image/png,image/webp" onChange={(e) => void resimSec(e.target.files?.[0])} className={alan} />
          </label>
        </div>
        {resim && Math.min(resim.tam.width, resim.tam.height) < 2000 && <p className="text-amber-700">Resim {resim.tam.width} × {resim.tam.height} piksel; yakınlaşınca bulanık görünebilir. Kısa kenarı 3.000 pikselden büyük dosya önerilir.</p>}
        <label className="block text-stone-600">Eser hakkında bildikleriniz (isteğe bağlı)
          <textarea value={not} onChange={(e) => setNot(e.target.value)} rows={2} maxLength={1000} placeholder="Ör. Ressam: Gustav Klimt, 1910. Kendi tasarımımsa: konusu ve hikâyesi" className={alan} />
        </label>
        <label className="flex items-center gap-2"><input type="checkbox" checked={masal} onChange={(e) => setMasal(e.target.checked)} /> Araştırma yapma, konusundan masal yaz</label>
        {urun && (
          <fieldset>
            <legend className="text-stone-600">Kapanışta görünecek odalar (sonuncusu mağaza adıyla durur)</legend>
            {urun.gorseller.length ? (
              <div className="mt-2 flex flex-wrap gap-2">
                {urun.gorseller.map((g, n) => (
                  <label key={n} className={`cursor-pointer rounded border-2 ${odaNo.includes(n) ? "border-stone-900" : "border-transparent opacity-60"}`}>
                    <input type="checkbox" className="sr-only" checked={odaNo.includes(n)} onChange={() => setOdaNo((o) => (o.includes(n) ? o.filter((x) => x !== n) : [...o, n]))} />
                    {/* eslint-disable-next-line @next/next/no-img-element */}
                    <img src={g} alt={`${n + 1}. görsel`} referrerPolicy="no-referrer" className="h-24 w-16 rounded object-cover" />
                  </label>
                ))}
              </div>
            ) : <p className="mt-1 text-amber-700">Bu ürünün görsel linkleri yok; kapanışta tablonun kendisi görünür.</p>}
          </fieldset>
        )}
        <div className="flex flex-wrap items-center gap-3">
          <button disabled={!hazir || !urun || !resim || durum !== null} onClick={() => yazdir(tarzlar)} className="rounded-md bg-stone-900 px-4 py-2 font-medium text-white hover:bg-stone-700 disabled:opacity-50">{varMi ? "İki anlatımı yeniden yaz" : "Araştır ve iki anlatım yaz"}</button>
          {durum && <span role="status" className="text-stone-600">{durum}</span>}
        </div>
        {hata && <p role="alert" className="text-red-700">{hata}</p>}
      </section>

      {taslak.arastirma && (
        <details className="rounded-md border border-stone-200 bg-white p-4" open={bilinmiyor}>
          <summary className="cursor-pointer font-medium">{bilinmiyor ? "Eser hakkında güvenilir bilgi bulunamadı" : `Araştırma notu ve kaynaklar (${taslak.arastirma.kaynaklar.length})`}</summary>
          {bilinmiyor ? <p className="mt-2 text-stone-600">Metin, tablonun konusundan yazıldı. Bildiğiniz bir şey varsa yukarıya yazıp yeniden deneyin.</p> : (
            <>
              <p className="mt-2 whitespace-pre-line text-stone-700">{taslak.arastirma.metin.replaceAll("**", "")}</p>
              {taslak.arastirma.kaynaklar.length ? <ul className="mt-3 flex flex-wrap gap-x-4 gap-y-1">{taslak.arastirma.kaynaklar.map((k) => <li key={k.url}><a href={k.url} target="_blank" rel="noreferrer" className="underline">{k.ad}</a></li>)}</ul> : <p className="mt-2 text-amber-700">Kaynak bağlantısı gelmedi; bilgileri kendiniz doğrulayın.</p>}
            </>
          )}
        </details>
      )}

      {varMi && !resim && <p className="text-stone-600">Bu ürünün daha önce yazılmış metni var. Devam etmek için tablonun büyük resmini seçin.</p>}
      {varMi && resim && urun && (
        <section>
          <div role="tablist" className="flex gap-2">
            {tarzlar.map((t) => <button key={t} role="tab" aria-selected={secili === t} onClick={() => setSecili(t)} className={`rounded-full border px-4 py-1.5 font-medium ${secili === t ? "border-stone-900 bg-stone-900 text-white" : "border-stone-300 bg-white hover:bg-stone-100"}`}>{TARZLAR[t].ad}</button>)}
          </div>
          {tarzlar.map((t) => {
            const senaryo = taslak.senaryolar[t];
            return (
              <div key={`${model}-${t}`} role="tabpanel" hidden={secili !== t} className="mt-4">
                {senaryo ? <><Surum tarz={t} model={model} marka={marka} resim={resim} resimUrl={resim.url} odalar={odalar} senaryo={senaryo} gorunur={secili === t} degistir={(s) => taslakYaz({ ...taslak, senaryolar: { ...taslak.senaryolar, [t]: s } })} yenidenYaz={() => yazdir([t])} mesgul={durum !== null} />
                  <Kolaj tarz={t} model={model} marka={marka} resim={resim} odalar={odalar} senaryo={senaryo} gorunur={secili === t} /></>
                  : <button disabled={durum !== null} onClick={() => yazdir([t])} className="rounded-md border border-stone-300 px-3 py-2 font-medium hover:bg-stone-100">Bu anlatımı yaz</button>}
              </div>
            );
          })}
        </section>
      )}
    </div>
  );
}
