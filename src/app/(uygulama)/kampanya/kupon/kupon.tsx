"use client";

import { useState, useTransition } from "react";
import type { FiyatAyari } from "@/lib/fiyat";
import type { OlcuVerisi } from "@/lib/fiyat-verisi";
import { aralikGecerli, cakisir, enKotuKatmanlar, giderBul, indirimUygula, katmanGecerli, type Promosyon, teklifHesapla } from "@/lib/kampanya";
import type { Urun } from "@/lib/kampanya-verisi";
import { KUPON_TURLERI } from "@/lib/kupon";
import { para, sayiOku } from "@/lib/sayi";
import type { Sonuc } from "../../form";
import { promosyonKaydet } from "../islemler";
import { alan, KatmanAlanlari, katmanOku, type KatmanYazisi, koyuDugme, sonrakiKutu, sonuclar, yuzde } from "../ortak";

const turler: string[] = Object.values(KUPON_TURLERI);

export function Kupon({ ayar, olculer, urunler, promosyonlar, bugun }: { ayar: FiyatAyari; olculer: OlcuVerisi[]; urunler: Urun[]; promosyonlar: Promosyon[]; bugun: string }) {
  const [yazi, setYazi] = useState({ tur: turler[0], model: "", adet: "", plus: false, baslangic: bugun, bitis: "" });
  const [katmanYazisi, setKatman] = useState<KatmanYazisi>({ tur: "tl", deger: "", altLimit: "", trendyolPayi: "", enCok: "" });
  const [mesaj, setMesaj] = useState<Sonuc>(null);
  const [bekliyor, baslat] = useTransition();
  const degistir = (yeni: Partial<typeof yazi>) => setYazi((y) => ({ ...y, ...yeni }));

  const katman = katmanOku(katmanYazisi);
  const gecerli = katmanGecerli(katman);
  const urun = urunler.find((u) => u.model === yazi.model);
  const aralik = { baslangic: yazi.baslangic, bitis: yazi.bitis || yazi.baslangic };
  const kampanyalar = promosyonlar.filter((p) => p.tur === "kampanya" && p.karar !== "katilmadi" && cakisir(p, aralik));

  const satirlar = olculer.flatMap((o) => {
    const varyant = urun?.varyantlar[o.id];
    if (urun && !varyant) return [];
    const fiyat = varyant?.fiyat ?? o.fiyat;
    const gider = giderBul(o, o.istisna.komisyon ?? varyant?.komisyon ?? ayar.komisyon, ayar);
    if (fiyat === null || !gider) return [];
    const barkodlar = new Set((urun ? [urun] : urunler).flatMap((u) => u.varyantlar[o.id]?.barkod ?? []));
    const binen = kampanyalar.filter((p) => p.urunler.some((u) => barkodlar.has(u.barkod)));
    const kupon = gecerli ? [katman] : [];
    return [{
      o, fiyat,
      yuk: fiyat - indirimUygula(fiyat, kupon).satici,
      tek: teklifHesapla(fiyat, gider, kupon, ayar),
      birlikte: binen.length ? teklifHesapla(fiyat, gider, [...enKotuKatmanlar(fiyat, binen), ...kupon], ayar) : null,
    }];
  });
  const adet = sayiOku(yazi.adet) || null;
  const enCokYuk = Math.max(0, ...satirlar.map((s) => s.yuk));
  const kotu = satirlar.filter((s) => ["zarar", "asgari"].includes((s.birlikte ?? s.tek).sonuc)).length;

  const kaydet = () =>
    baslat(async () => {
      setMesaj(await promosyonKaydet({
        tur: "kupon", ad: yazi.tur, baslangic: yazi.baslangic, bitis: yazi.bitis, katman,
        ayrinti: { adet, plus: yazi.plus, kapsam: urun ? urun.model : "Tüm ürünler" },
        urunler: urun ? satirlar.map((s) => ({ barkod: urun.varyantlar[s.o.id].barkod, fiyat: s.fiyat, musteri: Math.round(s.tek.musteri * 100) / 100 })) : [],
      }));
    });

  return (
    <div className="mt-6 space-y-6 text-sm" onKeyDown={sonrakiKutu}>
      <section className="space-y-4 rounded-md border border-stone-200 bg-white p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-stone-600">Kupon türü<select value={yazi.tur} onChange={(e) => degistir({ tur: e.target.value })} className={alan}>{turler.map((t) => <option key={t}>{t}</option>)}</select></label>
          <label className="text-stone-600">Kapsam
            <select value={yazi.model} onChange={(e) => degistir({ model: e.target.value })} className={alan}>
              <option value="">Tüm ürünler</option>
              {urunler.map((u) => <option key={u.model} value={u.model}>{u.model} · {u.ad}</option>)}
            </select>
          </label>
        </div>
        <KatmanAlanlari deger={katmanYazisi} degistir={(yeni) => setKatman((k) => ({ ...k, ...yeni }))} />
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-stone-600">Kullanım sınırı (adet)<input inputMode="numeric" value={yazi.adet} placeholder="Sınırsız" onChange={(e) => degistir({ adet: e.target.value })} className={alan} /></label>
          <label className="text-stone-600">Başlangıç<input type="date" value={yazi.baslangic} onChange={(e) => degistir({ baslangic: e.target.value })} className={alan} /></label>
          <label className="text-stone-600">Bitiş<input type="date" value={yazi.bitis} min={yazi.baslangic} onChange={(e) => degistir({ bitis: e.target.value })} className={alan} /></label>
        </div>
        <label className="flex items-center gap-2"><input type="checkbox" checked={yazi.plus} onChange={(e) => degistir({ plus: e.target.checked })} />Trendyol Plus&apos;a özel</label>
        <button type="button" onClick={kaydet} disabled={bekliyor || !gecerli || !aralikGecerli(yazi)} className={koyuDugme}>Kuponu kaydet</button>
        {mesaj && <p role="status" className={mesaj.tamam ? "text-green-700" : "text-red-700"}>{mesaj.mesaj}</p>}
      </section>
      <section>
        <h2 className="font-medium">Kupon kullanılan siparişte kâr</h2>
        {!gecerli ? <p className="mt-1 text-stone-600">İndirimi yazın; TL indirimi alt limitten küçük olmalı.</p> : (
          <>
            <p className={`mt-1 ${kotu ? "text-red-700" : "text-green-700"}`}>{kotu ? `${kotu} ölçüde ${ayar.asgari === null ? "zarar var" : "kâr asgarinin altında"}.` : `Bütün ölçüler ${ayar.asgari === null ? "kârda" : "asgari kârın üstünde"}.`}</p>
            <p className="mt-1 text-stone-600">
              Ürün başına size yükü en çok {para(enCokYuk)} TL. {adet ? `${adet} kupon tek ürünlük siparişlerde kullanılırsa toplam en çok ${para(enCokYuk * adet)} TL.` : "Kullanım sınırı yok; toplam yükün üst sınırı da yok."}
              {katman.altLimit > 0 && " Alt limitin altındaki ölçülerde, indirimin sepetten o ürüne düşen payı alınır."}
            </p>
          </>
        )}
        {kampanyalar.length > 0 && <p className="mt-1 text-stone-600">Aynı tarihlerdeki kampanyalar: {kampanyalar.map((k) => k.ad).join("; ")}.</p>}
        <p className="mt-1 text-stone-500">Kazanılmış kupon, siz iptal etseniz de süresi dolana kadar kullanılabilir.</p>
        <div className="mt-2 overflow-x-auto rounded-md border border-stone-200 bg-white">
          <table className="w-full whitespace-nowrap text-right">
            <thead className="border-b border-stone-200 text-stone-500"><tr>{["Ölçü", "Fiyat", "Müşteri öder", "Net kâr", "Kampanyayla birlikte"].map((b, i) => <th key={b} className={`px-3 py-2 font-normal ${i ? "" : "text-left"}`}>{b}</th>)}</tr></thead>
            <tbody>
              {satirlar.map(({ o, fiyat, tek, birlikte }) => (
                <tr key={o.id} className="border-t border-stone-100">
                  <td className="px-3 py-1.5 text-left">{o.yukseklik} × {o.en}</td><td className="px-3">{para(fiyat)}</td><td className="px-3">{para(tek.musteri)}</td>
                  {[tek, birlikte].map((h, i) => <td key={i} className="px-3">{h ? <span className={`rounded px-1.5 py-0.5 ${sonuclar[h.sonuc][1]}`}>{para(h.kar)} ({yuzde(h.maliyetOrani)})</span> : "—"}</td>)}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
