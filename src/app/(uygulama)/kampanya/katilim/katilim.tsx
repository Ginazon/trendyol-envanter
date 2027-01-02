"use client";

import { useState } from "react";
import type { FiyatAyari } from "@/lib/fiyat";
import type { OlcuVerisi } from "@/lib/fiyat-verisi";
import { cakisir, enKotuKatmanlar, giderBul, kampanyaAdiOku, type Promosyon, teklifHesapla, yasalReferans } from "@/lib/kampanya";
import type { Urun, Varyant } from "@/lib/kampanya-verisi";
import { gonder, gonderIndir } from "@/lib/indir";
import { para, sayiOku } from "@/lib/sayi";
import type { KampanyaDosyasi } from "@/lib/trendyol/kampanya-dosyasi";
import { acikDugme, alan, KatmanAlanlari, katmanOku, katmanYaz, type KatmanYazisi, koyuDugme, sonrakiKutu, sonuclar, tarihYaz, yuzde } from "../ortak";
import { BitisAlani } from "../bitis-alani";
import type { KampanyaSecimi } from "./dosya/route";

const YOL = "/kampanya/katilim/dosya";
type Durum = { id: string; ad: string; katman: KatmanYazisi; baslangic: string; bitis: string; bitisSaati: string | null; fiyatlar: Record<string, string>; secili: Record<string, boolean> };
type Bilinen = { urun: Urun; olcu: OlcuVerisi; varyant: Varyant };

export function Katilim({ ayar, olculer, urunler, promosyonlar, bugun }: { ayar: FiyatAyari; olculer: OlcuVerisi[]; urunler: Urun[]; promosyonlar: Promosyon[]; bugun: string }) {
  const [dosya, setDosya] = useState<File | null>(null);
  const [icerik, setIcerik] = useState<KampanyaDosyasi | null>(null);
  const [durumlar, setDurumlar] = useState<Durum[]>([]);
  const [bekliyor, setBekliyor] = useState(false);
  const [mesaj, setMesaj] = useState<{ tamam: boolean; metin: string } | null>(null);

  const bilinenler = new Map<string, Bilinen>(urunler.flatMap((urun) => olculer.flatMap((olcu) => (urun.varyantlar[olcu.id] ? [[urun.varyantlar[olcu.id].barkod, { urun, olcu, varyant: urun.varyantlar[olcu.id] }] as const] : []))));
  const satirlar = icerik?.satirlar.filter((s) => bilinenler.has(s.barkod)) ?? [];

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
      setIcerik(null);
      if (!secilen) return null;
      const form = new FormData();
      form.set("dosya", secilen);
      const gelen: KampanyaDosyasi = await (await gonder(YOL, form)).json();
      setDurumlar(gelen.kampanyalar.map((k, i) => ({
        ...k, katman: katmanYaz(kampanyaAdiOku(k.ad)), baslangic: bugun, bitis: "", bitisSaati: null, secili: {},
        fiyatlar: Object.fromEntries(gelen.satirlar.map((s) => [s.barkod, String(s.teklifler[i].enCok).replace(".", ",")])),
      })));
      setIcerik(gelen);
      setDosya(secilen);
      return null;
    });

  const degistir = (i: number, yeni: (d: Durum) => Partial<Durum>) => setDurumlar((d) => d.with(i, { ...d[i], ...yeni(d[i]) }));
  const secilenler = (d: Durum) => satirlar.filter((s) => d.secili[s.barkod]);
  /** Yazılan fiyat son 10 günün en düşüğünden yüksekse önceki fiyat olarak gösterilemez. */
  const dinleniyor = (h: ReturnType<typeof hesapla>) => Boolean(h?.referans && h.fiyat > h.referans.fiyat);
  const toplam = durumlar.reduce((n, d) => n + secilenler(d).length, 0);

  const indir = () =>
    calistir(async () => {
      const secim = durumlar.flatMap((d): KampanyaSecimi[] => {
        const urunleri = secilenler(d).map((s) => {
          const fiyat = sayiOku(d.fiyatlar[s.barkod]);
          if (!fiyat) throw new Error(`${s.barkod}: fiyat okunamadı.`);
          return { barkod: s.barkod, fiyat };
        });
        return urunleri.length ? [{ id: d.id, katman: katmanOku(d.katman), baslangic: d.baslangic, bitis: d.bitis, bitisSaati: d.bitisSaati, urunler: urunleri }] : [];
      });
      const sorunlu = durumlar.flatMap((d, i) => secilenler(d).filter((s) => dinleniyor(hesapla(i, s.barkod))).map((s) => s.barkod));
      if (sorunlu.length && !confirm(`${sorunlu.length} ürünün fiyatı son 10 günün en düşük fiyatından yüksek; fiyatı dinleniyor olabilir:\n${[...new Set(sorunlu)].join("\n")}\n\nYine de dosyaya girsin mi?`)) return null;
      const form = new FormData();
      form.set("dosya", dosya!);
      form.set("secim", JSON.stringify(secim));
      return `${await gonderIndir(YOL, form)} indi. Trendyol'da şablonu indirdiğiniz Kampanyalar ekranından yükleyin; kabul edilince Kayıtlar sayfasında "Katıldım" olarak işaretleyin.`;
    });

  /** Seçilen ürünün kampanyadaki kârı, üstüne binebilecek diğer indirimlerle birlikte. */
  function hesapla(i: number, barkod: string) {
    const d = durumlar[i];
    const { olcu, varyant } = bilinenler.get(barkod)!;
    const fiyat = sayiOku(d.fiyatlar[barkod]);
    const gider = giderBul(olcu, olcu.istisna.komisyon ?? varyant.komisyon ?? ayar.komisyon, ayar);
    if (!fiyat || !gider) return null;
    const katman = katmanOku(d.katman);
    const aralik = { baslangic: d.baslangic, bitis: d.bitis || d.baslangic };
    const digerleri = [
      ...promosyonlar.filter((p) => p.tur !== "teklif" && p.karar !== "katilmadi" && !durumlar.some((x) => x.id === p.trendyol_id) && cakisir(p, aralik) && ((p.tur === "kupon" && !p.urunler.length) || p.urunler.some((u) => u.barkod === barkod))),
      ...durumlar.filter((x, j) => j !== i && x.secili[barkod] && cakisir({ baslangic: x.baslangic, bitis: x.bitis || x.baslangic }, aralik)).map((x) => ({ tur: "kampanya" as const, ad: x.ad, katman: katmanOku(x.katman) })),
    ];
    return {
      fiyat,
      tek: teklifHesapla(fiyat, gider, [katman], ayar),
      birlikte: digerleri.length ? teklifHesapla(fiyat, gider, enKotuKatmanlar(fiyat, [{ tur: "kampanya", ad: d.ad, katman }, ...digerleri]), ayar) : null,
      referans: d.baslangic ? yasalReferans(varyant.gecmis, promosyonlar, barkod, d.baslangic) : null,
    };
  }

  return (
    <div className="mt-6 space-y-4 text-sm">
      <div className="rounded-md border border-stone-200 bg-white p-4">
        <label className="block font-medium">Kampanya dosyası (coklu-kampanya….xlsx)
          <input type="file" accept=".xlsx" disabled={bekliyor} className="mt-1 block font-normal" onChange={(e) => sec(e.currentTarget.files?.[0] ?? null)} />
        </label>
        {icerik && <p className="mt-3 text-stone-600">{durumlar.length} kampanya, sistemdeki kanvaslardan {satirlar.length} satır. Dosyadaki diğer {icerik.satirlar.length - satirlar.length} ürün eski ürünlerinizdir, onlara dokunulmaz.</p>}
        {bekliyor && <p className="mt-3 text-stone-500">Çalışıyor…</p>}
      </div>
      {durumlar.length > 0 && icerik && durumlar.map((d, i) => {
        const uygunlar = satirlar.filter((s) => s.teklifler[i].uygun);
        const hesaplar = new Map(uygunlar.map((s) => [s.barkod, hesapla(i, s.barkod)]));
        const karliHepsi = uygunlar.filter((s) => {
          const h = hesaplar.get(s.barkod);
          const sonuc = (h?.birlikte ?? h?.tek)?.sonuc;
          return sonuc === "uygun" || sonuc === "hedef";
        });
        const karli = karliHepsi.filter((s) => !dinleniyor(hesaplar.get(s.barkod) ?? null));
        const n = secilenler(d).length;
        const digerUygun = icerik.satirlar.filter((s) => s.teklifler[i].uygun).length - uygunlar.length;
        return (
          <details key={d.id} open className="rounded-md border border-stone-200 bg-white p-4" onKeyDown={sonrakiKutu}>
            <summary className="cursor-pointer"><span className="font-medium">{d.ad}</span> <span className="text-stone-500">· No {d.id} · {uygunlar.length ? `${uygunlar.length} kanvas ürün girebilir, ${n} seçili` : "kanvas ürünlerin hiçbiri uygun değil"}</span></summary>
            {!uygunlar.length && (
              <p className="mt-3 max-w-3xl text-stone-600">
                Trendyol bu kampanyada {digerUygun} ürünü uygun görüyor; hepsi sistemde olmayan eski ürünler. Kanvaslarınız {satirlar.length ? "dosyada \"Uygun değil\" olarak işaretli" : "dosyada hiç yok"}. Kampanyanın katılım koşuluna ve fiyat kuralına Trendyol ekranından bakın. Trendyol birden çok dosya indirdiyse (part_2 gibi) onları da deneyin.
              </p>
            )}
            {uygunlar.length > 0 && (
              <div className="mt-3 space-y-3">
                <p className="text-stone-600">İndirim kampanya adından okundu; Trendyol&apos;daki koşulla karşılaştırın. Tarihler dosyada yok, kampanya ekranından yazın.</p>
                <KatmanAlanlari deger={d.katman} degistir={(yeni) => degistir(i, (x) => ({ katman: { ...x.katman, ...yeni } }))} />
                <div className="grid gap-3 sm:grid-cols-2">
                  <label className="text-stone-600">Başlangıç<input type="date" value={d.baslangic} onChange={(e) => degistir(i, () => ({ baslangic: e.target.value }))} className={alan} /></label>
                  <BitisAlani enAz={d.baslangic} degisti={(b) => degistir(i, () => b)} />
                </div>
                <div className="flex flex-wrap gap-2">
                  <button type="button" className={acikDugme} onClick={() => degistir(i, () => ({ secili: Object.fromEntries(karli.map((s) => [s.barkod, true])) }))}>{ayar.asgari === null ? "Zarar etmeyenleri seç" : "Asgari kârı geçenleri seç"} ({karli.length})</button>
                  <button type="button" className={acikDugme} onClick={() => degistir(i, () => ({ secili: {} }))}>Seçimi kaldır</button>
                </div>
                {karliHepsi.length > karli.length && <p className="text-amber-700">{karliHepsi.length - karli.length} ürün toplu seçime girmez: son 10 günde daha ucuzdu, fiyatı dinleniyor.</p>}
                <ul className="divide-y divide-stone-100 border-t border-stone-100">
                  {uygunlar.map((s) => {
                    const { urun, olcu } = bilinenler.get(s.barkod)!;
                    const h = hesaplar.get(s.barkod);
                    const enCok = s.teklifler[i].enCok;
                    return (
                      <li key={s.barkod} className="flex flex-wrap items-start gap-x-4 gap-y-2 py-2">
                        <label className="flex min-w-56 flex-1 items-start gap-2">
                          <input type="checkbox" className="mt-1" checked={!!d.secili[s.barkod]} onChange={(e) => degistir(i, (x) => ({ secili: { ...x.secili, [s.barkod]: e.target.checked } }))} />
                          <span>{olcu.yukseklik} × {olcu.en} cm · {urun.model}<span className="block text-stone-500">Şu an {para(s.fiyat)} TL, en çok {para(enCok)} TL</span></span>
                        </label>
                        <input inputMode="decimal" aria-label={`${s.barkod} fiyat`} value={d.fiyatlar[s.barkod]} onChange={(e) => degistir(i, (x) => ({ fiyatlar: { ...x.fiyatlar, [s.barkod]: e.target.value } }))} className="w-28 rounded border border-stone-300 px-2 py-1.5" />
                        <div className="min-w-64 flex-1 space-y-1">
                          {!h ? <p className="text-red-700">Fiyat okunamadı veya ölçünün maliyeti eksik.</p> : (
                            <>
                              {h.fiyat > enCok && <p className="text-red-700">En çok {para(enCok)} TL yazılabilir.</p>}
                              <p className={`rounded px-2 py-1 ${sonuclar[h.tek.sonuc][1]}`}>Kâr {para(h.tek.kar)} TL ({yuzde(h.tek.maliyetOrani)}) · müşteri {para(h.tek.musteri)} TL öder</p>
                              {h.birlikte && <p className={`rounded px-2 py-1 ${sonuclar[h.birlikte.sonuc][1]}`}>Diğer kupon ve kampanyalarla: {para(h.birlikte.kar)} TL ({yuzde(h.birlikte.maliyetOrani)})</p>}
                              {!h.referans ? <p className="text-amber-700">Fiyat geçmişi yok; yasal kontrol yapılamadı.</p>
                                : h.fiyat > h.referans.fiyat && <p className="text-red-700">Son 10 günde {para(h.referans.fiyat)} TL{h.referans.kampanya ? ` (${h.referans.kampanya})` : ""}; önceki fiyat bundan yüksek gösterilemez.</p>}
                            </>
                          )}
                        </div>
                      </li>
                    );
                  })}
                </ul>
                {satirlar.length > uygunlar.length && <p className="text-stone-500">{satirlar.length - uygunlar.length} kanvas ürünü Trendyol bu kampanyaya uygun görmedi.</p>}
                {d.bitis && d.bitis >= d.baslangic && <p className="text-stone-500">{tarihYaz(d.baslangic)} – {tarihYaz(d.bitis)} arası hesaplandı.</p>}
              </div>
            )}
          </details>
        );
      })}
      {dosya && <button type="button" onClick={indir} disabled={bekliyor || !toplam} className={koyuDugme}>Katılım Excel&apos;ini indir ({toplam} seçim)</button>}
      {mesaj && <p role="status" className={mesaj.tamam ? "text-green-700" : "text-red-700"}>{mesaj.metin}</p>}
    </div>
  );
}
