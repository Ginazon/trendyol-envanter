"use client";

import Link from "next/link";
import { useState, useTransition } from "react";
import { type FiyatAyari, gerekenFiyat } from "@/lib/fiyat";
import type { OlcuVerisi } from "@/lib/fiyat-verisi";
import { aralikGecerli, giderBul, indirimUygula, type Katman, type Promosyon, teklifHesapla, temizTarih, yasalReferans } from "@/lib/kampanya";
import type { Urun } from "@/lib/kampanya-verisi";
import { para, sayiOku } from "@/lib/sayi";
import type { Sonuc } from "../form";
import { promosyonKaydet } from "./islemler";
import { BitisAlani } from "./bitis-alani";
import { acikDugme, alan, sonrakiKutu, sonuclar, tarihYaz, yuzde } from "./ortak";

const SATIR = 5;
const bos = () => Array.from({ length: SATIR }, () => ({ fiyat: "", komisyon: "" }));
/** Adet kampanyalarının sepet yüzdesi karşılığı. */
const kaliplar = [["2 al 1 öde", "50"], ["3 al 2 öde", "33,33"], ["4 al 3 öde", "25"], ["2. ürüne %50", "25"], ["2. ürüne %30", "15"]] as const;

export function Hesaplayici({ ayar, olculer, urunler, promosyonlar, bugun }: { ayar: FiyatAyari; olculer: OlcuVerisi[]; urunler: Urun[]; promosyonlar: Promosyon[]; bugun: string }) {
  const [model, setModel] = useState("");
  const [olcuId, setOlcuId] = useState(olculer[0].id);
  const [teklifler, setTeklifler] = useState(bos);
  const [yazi, setYazi] = useState({ sepet: "", kupon: "", limit: "", pay: "", baslangic: bugun, bitis: "", bitisSaati: null as string | null });
  const [mesaj, setMesaj] = useState<Sonuc>(null);
  const [bekliyor, baslat] = useTransition();

  const yaziDegistir = (yeni: Partial<typeof yazi>) => setYazi((y) => ({ ...y, ...yeni }));
  const teklifDegistir = (i: number, yeni: { fiyat?: string; komisyon?: string }) => setTeklifler((t) => t.with(i, { ...t[i], ...yeni }));

  const urun = urunler.find((u) => u.model === model);
  const secenekler = urun ? olculer.filter((o) => urun.varyantlar[o.id]) : olculer;
  const olcu = secenekler.find((o) => o.id === olcuId) ?? secenekler[0] ?? olculer[0];
  const varyant = urun?.varyantlar[olcu.id];
  const oku = (s: string) => sayiOku(s) ?? 0;
  const trendyolPayi = Math.min(100, oku(yazi.pay));
  const katmanlar = ([
    { tur: "yuzde", deger: Math.min(100, oku(yazi.sepet)), altLimit: 0, trendyolPayi },
    { tur: "tl", deger: oku(yazi.kupon), altLimit: oku(yazi.limit), trendyolPayi },
  ] satisfies Katman[]).filter((k) => k.deger > 0);

  const normalKomisyon = olcu.istisna.komisyon ?? varyant?.komisyon ?? ayar.komisyon;
  const normalFiyat = varyant?.fiyat ?? olcu.fiyat;
  const referans = varyant && yazi.baslangic ? yasalReferans(varyant.gecmis, promosyonlar, varyant.barkod, yazi.baslangic) : null;

  const satirlar = [
    ...(normalFiyat === null ? [] : [{ ad: "Şu anki fiyat", fiyat: normalFiyat, komisyon: normalKomisyon }]),
    ...teklifler.flatMap((t, i) => {
      const fiyat = sayiOku(t.fiyat);
      return fiyat ? [{ ad: `${i + 1}. teklif`, fiyat, komisyon: sayiOku(t.komisyon) ?? normalKomisyon }] : [];
    }),
  ].flatMap((s) => {
    const gider = giderBul(olcu, s.komisyon, ayar);
    return gider ? [{ ...s, h: teklifHesapla(s.fiyat, gider, katmanlar, ayar) }] : [];
  });
  const enIyi = satirlar.length > 1 ? satirlar.reduce((a, b) => (b.h.kar > a.h.kar ? b : a)) : null;

  // Kupon ilan fiyatını değiştirmez; kaydedilen teklif fiyatına girmez (K-77).
  const ilanFiyati = (fiyat: number) => Math.round(indirimUygula(fiyat, katmanlar.filter((k) => k.tur === "yuzde")).musteri * 100) / 100;
  const kaydet = (s: (typeof satirlar)[number]) =>
    baslat(async () => {
      const barkodlar = urun ? [urun.varyantlar[olcu.id].barkod] : urunler.flatMap((u) => u.varyantlar[olcu.id]?.barkod ?? []);
      setMesaj(await promosyonKaydet({
        tur: "teklif", ad: `${urun?.model ?? "Bütün tasarımlar"} ${olcu.yukseklik} × ${olcu.en}: ${para(s.fiyat)} TL, komisyon ${yuzde(s.komisyon)}`, baslangic: yazi.baslangic, bitis: yazi.bitis, katman: null,
        ayrinti: { bitisSaati: yazi.bitisSaati, komisyon: s.komisyon }, urunler: barkodlar.map((barkod) => ({ barkod, fiyat: s.fiyat, musteri: ilanFiyati(s.fiyat) })),
      }));
    });

  return (
    <div className="mt-6 space-y-6 text-sm" onKeyDown={sonrakiKutu}>
      <section className="space-y-4 rounded-md border border-stone-200 bg-white p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-stone-600">Ürün
            <select value={model} onChange={(e) => setModel(e.target.value)} className={alan}>
              <option value="">Bütün tasarımlar (ölçü fiyatı)</option>
              {urunler.map((u) => <option key={u.model} value={u.model}>{u.model} · {u.ad}</option>)}
            </select>
          </label>
          <label className="text-stone-600">Ölçü
            <select value={olcu.id} onChange={(e) => setOlcuId(e.target.value)} className={alan}>
              {secenekler.map((o) => <option key={o.id} value={o.id}>{o.yukseklik} × {o.en} cm · {para(urun?.varyantlar[o.id]?.fiyat ?? o.fiyat)} TL</option>)}
            </select>
          </label>
        </div>
        <fieldset>
          <legend className="font-medium">Trendyol&apos;un teklifleri</legend>
          <p className="text-stone-600">Komisyon tarifesindeki fiyat aralıkları, Plus, etiket veya flaş teklifi. Komisyonu boş bırakırsanız {yuzde(normalKomisyon)} alınır.</p>
          <div className="mt-2 max-w-md space-y-2">
            {teklifler.map((t, i) => (
              <div key={i} className="flex items-center gap-2">
                <span className="w-5 text-stone-500">{i + 1}.</span>
                {(["fiyat", "komisyon"] as const).map((k) => (
                  <input key={k} inputMode="decimal" value={t[k]} placeholder={k === "fiyat" ? "Fiyat (TL)" : "Komisyon %"} aria-label={`${i + 1}. teklif ${k}`} onChange={(e) => teklifDegistir(i, { [k]: e.target.value })} className="min-w-0 flex-1 rounded border border-stone-300 bg-white px-2 py-2" />
                ))}
              </div>
            ))}
          </div>
          <button type="button" onClick={() => setTeklifler(bos())} className="mt-2 rounded-md border border-stone-300 px-3 py-1.5 hover:bg-stone-100">Teklifleri temizle</button>
        </fieldset>
        <fieldset>
          <legend className="font-medium">Üstüne binen indirim ve kupon</legend>
          <div className="mt-2 grid gap-3 sm:grid-cols-4">
            {([["sepet", "Sepet indirimi (%)"], ["kupon", "Kupon veya indirim (TL)"], ["limit", "Sepet alt limiti (TL)"], ["pay", "Trendyol'un karşıladığı pay (%)"]] as const).map(([k, ad]) => (
              <label key={k} className="text-stone-600">{ad}<input inputMode="decimal" value={yazi[k]} onChange={(e) => yaziDegistir({ [k]: e.target.value })} className={alan} /></label>
            ))}
          </div>
          <div className="mt-2 flex flex-wrap gap-2">
            {kaliplar.map(([ad, oran]) => <button key={ad} type="button" onClick={() => yaziDegistir({ sepet: oran })} className="rounded border border-stone-300 px-2 py-1 hover:bg-stone-100">{ad}</button>)}
          </div>
          <p className="mt-1 text-stone-500">Adet kampanyasında kâr, sepetteki ürün başına ortalamadır; ürünler aynı ölçüde ve kargoları ayrı sayılır.</p>
        </fieldset>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-stone-600">Kampanya başlangıcı<input type="date" value={yazi.baslangic} onChange={(e) => yaziDegistir({ baslangic: e.target.value })} className={alan} /></label>
          <BitisAlani ad="Kampanya bitişi" enAz={yazi.baslangic} degisti={yaziDegistir} />
        </div>
      </section>

      <section>
        <h2 className="font-medium">Sonuç: {olcu.yukseklik} × {olcu.en} cm</h2>
        {ayar.hedef === null && ayar.asgari === null && <p className="mt-1 text-stone-600">Hedef ve asgari kâr girilmedi; yalnızca zarar gösterilir. <Link href="/olculer" className="underline">Fiyat ve kâr</Link> sayfasından yazın.</p>}
        {!satirlar.length && <p className="mt-1 text-stone-600">Bu ölçünün maliyeti veya fiyatı eksik.</p>}
        <ul className="mt-2 space-y-2">
          {satirlar.map((s) => {
            const [metin, renk] = sonuclar[s.h.sonuc];
            return (
              <li key={s.ad} className={`rounded-md p-3 ${renk}`}>
                <div className="flex flex-wrap justify-between gap-x-4"><strong>{s.ad}: {para(s.fiyat)} TL, komisyon {yuzde(s.komisyon)}</strong><strong>Net kâr {para(s.h.kar)} TL ({yuzde(s.h.maliyetOrani)})</strong></div>
                <div>{metin}{s === enIyi && " · En çok kazandıran"}{katmanlar.length > 0 && ` · Müşteri ${para(s.h.musteri)} TL öder`}</div>
                {referans && s.ad !== "Şu anki fiyat" && (
                  <div>{s.fiyat < referans.fiyat ? `Yasal indirim oranı ${yuzde((1 - s.fiyat / referans.fiyat) * 100)}` : "İndirim olarak gösterilemez: son 10 günün en düşük fiyatından düşük değil"}</div>
                )}
                {s.ad !== "Şu anki fiyat" && <button type="button" disabled={bekliyor || !aralikGecerli(yazi)} onClick={() => kaydet(s)} className={`mt-2 text-stone-900 ${acikDugme}`}>Teklifi kaydet</button>}
              </li>
            );
          })}
        </ul>
        {satirlar.length > 1 && !aralikGecerli(yazi) && <p className="mt-2 text-stone-500">Teklifi kaydetmek için kampanya bitişini de girin.</p>}
        {mesaj && <p role="status" className={`mt-2 ${mesaj.tamam ? "text-green-700" : "text-red-700"}`}>{mesaj.mesaj}</p>}
        <div className="mt-3 space-y-1 rounded-md border border-stone-200 bg-white p-3">
          <h3 className="font-medium">Yasal fiyat kontrolü</h3>
          {!urun ? <p>Kontrol için yukarıdan ürünü seçin; her ürünün fiyat geçmişi ayrıdır.</p>
            : !referans ? <p className="text-amber-700">Bu tarihten önce kaydedilmiş fiyat yok; son 10 günün en düşük fiyatını Trendyol&apos;dan kontrol edin.</p>
            : <>
                <p>Başlangıçtan önceki 10 günün en düşük fiyatı: <strong>{para(referans.fiyat)} TL</strong>{referans.kampanya && ` (${referans.kampanya})`}. İndirim oranı bu fiyata göre gösterilmelidir.</p>
                {normalFiyat !== null && referans.fiyat < normalFiyat && <p className="text-red-700">Şu anki fiyat {para(normalFiyat)} TL, ama son 10 günde daha ucuza satılmış. Önceki fiyat olarak {para(normalFiyat)} TL gösterilemez.</p>}
                {!referans.tam && <p className="text-amber-700">Fiyat kaydı 10 günü doldurmuyor; daha önce daha düşük fiyat uyguladıysanız o geçerlidir.</p>}
              </>}
          {yazi.bitis && yazi.bitis >= yazi.baslangic && <p>Kampanya {tarihYaz(yazi.bitis)} günü biterse, normal fiyatınız {tarihYaz(temizTarih(yazi.bitis))} gününden önce başlayan yeni bir indirimde önceki fiyat sayılmaz.</p>}
          <p className="text-stone-500">Kayıtlar Trendyol dosyalarını içe aktardıkça oluşur; arada yapılan değişiklikler görülmez. Bilgi amaçlıdır, hukuki görüş değildir.</p>
        </div>
      </section>

      <section>
        <h2 className="font-medium">Bu indirim ve kupon bütün ölçülerde</h2>
        <p className="mt-1 text-stone-600">Mağaza geneli kupon ve sepet indirimi için. &quot;En çok indirim&quot;, {ayar.asgari === null ? "zarar etmeden" : `asgari ${yuzde(ayar.asgari)} kârla`} verebileceğiniz toplam tutardır.</p>
        <div className="mt-2 overflow-x-auto rounded-md border border-stone-200 bg-white">
          <table className="w-full whitespace-nowrap text-right">
            <thead className="border-b border-stone-200 text-stone-500"><tr>{["Ölçü", "Fiyat", "Müşteri öder", "Net kâr", "Maliyete göre", "En çok indirim"].map((b, i) => <th key={b} className={`px-3 py-2 font-normal ${i ? "" : "text-left"}`}>{b}</th>)}</tr></thead>
            <tbody>
              {olculer.map((o) => {
                const gider = giderBul(o, o.istisna.komisyon ?? ayar.komisyon, ayar);
                if (!gider || o.fiyat === null) return null;
                const h = teklifHesapla(o.fiyat, gider, katmanlar, ayar);
                const taban = gerekenFiyat(ayar.asgari ?? 0, gider, ayar);
                return (
                  <tr key={o.id} className="border-t border-stone-100">
                    <td className="px-3 py-1.5 text-left">{o.yukseklik} × {o.en}</td><td className="px-3">{para(o.fiyat)}</td><td className="px-3">{para(h.musteri)}</td>
                    <td className="px-3"><span className={`rounded px-1.5 py-0.5 ${sonuclar[h.sonuc][1]}`}>{para(h.kar)}</span></td><td className="px-3">{yuzde(h.maliyetOrani)}</td>
                    <td className="px-3">{taban === null || taban >= o.fiyat ? "Yok" : `${para(o.fiyat - taban)} (${yuzde((1 - taban / o.fiyat) * 100)})`}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
