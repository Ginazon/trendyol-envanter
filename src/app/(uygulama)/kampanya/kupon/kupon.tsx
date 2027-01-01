"use client";

import { useState, useTransition } from "react";
import type { FiyatAyari } from "@/lib/fiyat";
import type { OlcuVerisi } from "@/lib/fiyat-verisi";
import { aralikGecerli, cakisir, enKotuKatmanlar, giderBul, indirimUygula, katmanGecerli, type Promosyon, teklifHesapla } from "@/lib/kampanya";
import type { Urun } from "@/lib/kampanya-verisi";
import { KUPON_TURLERI } from "@/lib/kupon";
import { para, sayiOku } from "@/lib/sayi";
import type { Sonuc } from "../../form";
import { BitisAlani } from "../bitis-alani";
import { promosyonKaydet } from "../islemler";
import { alan, KatmanAlanlari, katmanOku, type KatmanYazisi, koyuDugme, sonrakiKutu, sonuclar, yuzde } from "../ortak";

const turler: string[] = Object.values(KUPON_TURLERI);

export function Kupon({ ayar, olculer, urunler, promosyonlar, bugun }: { ayar: FiyatAyari; olculer: OlcuVerisi[]; urunler: Urun[]; promosyonlar: Promosyon[]; bugun: string }) {
  const [yazi, setYazi] = useState({ tur: turler[0], adet: "", plus: false, baslangic: bugun, bitis: "", bitisSaati: null as string | null });
  /** null: bütün ürünler. */
  const [modeller, setModeller] = useState<string[] | null>(null);
  const [katmanYazisi, setKatman] = useState<KatmanYazisi>({ tur: "tl", deger: "", altLimit: "", trendyolPayi: "", enCok: "" });
  const [mesaj, setMesaj] = useState<Sonuc>(null);
  const [bekliyor, baslat] = useTransition();
  const degistir = (yeni: Partial<typeof yazi>) => setYazi((y) => ({ ...y, ...yeni }));

  const katman = katmanOku(katmanYazisi);
  const gecerli = katmanGecerli(katman);
  const secili = modeller && urunler.filter((u) => modeller.includes(u.model));
  const aralik = { baslangic: yazi.baslangic, bitis: yazi.bitis || yazi.baslangic };
  const kampanyalar = promosyonlar.filter((p) => p.tur === "kampanya" && p.karar !== "katilmadi" && cakisir(p, aralik));

  const satirlar = olculer.flatMap((o) => {
    // Aynı ölçünün fiyatı veya komisyonu tasarımlar arasında farklıysa her biri ayrı satırdır.
    const gruplar = new Map<string, { fiyat: number; komisyon: number; modeller: string[]; barkodlar: Set<string> }>();
    for (const u of secili ?? []) {
      const v = u.varyantlar[o.id];
      const fiyat = v?.fiyat ?? o.fiyat;
      if (!v || fiyat === null) continue;
      const komisyon = o.istisna.komisyon ?? v.komisyon ?? ayar.komisyon;
      const anahtar = `${fiyat}|${komisyon}`;
      const grup = gruplar.get(anahtar) ?? { fiyat, komisyon, modeller: [], barkodlar: new Set() };
      grup.modeller.push(u.model);
      grup.barkodlar.add(v.barkod);
      gruplar.set(anahtar, grup);
    }
    if (!secili && o.fiyat !== null) gruplar.set("", { fiyat: o.fiyat, komisyon: o.istisna.komisyon ?? ayar.komisyon, modeller: [], barkodlar: new Set(urunler.flatMap((u) => u.varyantlar[o.id]?.barkod ?? [])) });
    return [...gruplar].flatMap(([anahtar, g]) => {
      const gider = giderBul(o, g.komisyon, ayar);
      if (!gider) return [];
      const binen = kampanyalar.filter((p) => p.urunler.some((u) => g.barkodlar.has(u.barkod)));
      const kupon = gecerli ? [katman] : [];
      return [{
        o, fiyat: g.fiyat, anahtar: `${o.id}|${anahtar}`, modeller: gruplar.size > 1 ? g.modeller.join(", ") : null,
        yuk: g.fiyat - indirimUygula(g.fiyat, kupon).satici,
        tek: teklifHesapla(g.fiyat, gider, kupon, ayar),
        birlikte: binen.length ? teklifHesapla(g.fiyat, gider, [...enKotuKatmanlar(g.fiyat, binen), ...kupon], ayar) : null,
      }];
    });
  });
  const adet = sayiOku(yazi.adet) || null;
  const enCokYuk = Math.max(0, ...satirlar.map((s) => s.yuk));
  const kotu = satirlar.filter((s) => ["zarar", "asgari"].includes((s.birlikte ?? s.tek).sonuc)).length;

  const kaydet = () =>
    baslat(async () => {
      setMesaj(await promosyonKaydet({
        tur: "kupon", ad: yazi.tur, baslangic: yazi.baslangic, bitis: yazi.bitis, katman,
        ayrinti: { bitisSaati: yazi.bitisSaati, adet, plus: yazi.plus, kapsam: !secili ? "Tüm ürünler" : secili.length > 1 ? `${secili.length} tasarım: ${secili.map((u) => u.model).join(", ")}` : secili[0].model },
        urunler: (secili ?? []).flatMap((u) => olculer.flatMap((o) => {
          const v = u.varyantlar[o.id];
          const fiyat = v?.fiyat ?? o.fiyat;
          return v && fiyat !== null ? [{ barkod: v.barkod, fiyat, musteri: Math.round(indirimUygula(fiyat, [katman]).musteri * 100) / 100 }] : [];
        })),
      }));
    });

  return (
    <div className="mt-6 space-y-6 text-sm" onKeyDown={sonrakiKutu}>
      <section className="space-y-4 rounded-md border border-stone-200 bg-white p-4">
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="text-stone-600">Kupon türü<select value={yazi.tur} onChange={(e) => degistir({ tur: e.target.value })} className={alan}>{turler.map((t) => <option key={t}>{t}</option>)}</select></label>
          <label className="text-stone-600">Kapsam
            <select value={modeller ? "secili" : ""} onChange={(e) => setModeller(e.target.value ? [] : null)} className={alan}>
              <option value="">Tüm ürünler</option>
              <option value="secili">Seçili ürünler</option>
            </select>
          </label>
        </div>
        {modeller && (
          <fieldset>
            <legend className="text-stone-600">Kupona girecek tasarımlar ({modeller.length} seçili)</legend>
            <ul className="mt-1 max-h-64 overflow-y-auto rounded border border-stone-300 px-2 py-1">
              {urunler.map((u) => (
                <li key={u.model}>
                  <label className="flex items-start gap-2 py-1.5">
                    <input type="checkbox" className="mt-1" checked={modeller.includes(u.model)} onChange={(e) => setModeller(e.target.checked ? [...modeller, u.model] : modeller.filter((m) => m !== u.model))} />
                    <span>{u.model} · {Object.keys(u.varyantlar).length} ölçü<span className="block text-stone-500">{u.ad}</span></span>
                  </label>
                </li>
              ))}
            </ul>
            <p className="mt-1 text-stone-500">Seçilen tasarımın bütün ölçüleri kupona girer. Trendyol&apos;da da aynı ürünleri seçin.</p>
          </fieldset>
        )}
        <KatmanAlanlari deger={katmanYazisi} degistir={(yeni) => setKatman((k) => ({ ...k, ...yeni }))} />
        <div className="grid gap-3 sm:grid-cols-3">
          <label className="text-stone-600">Kullanım sınırı (adet)<input inputMode="numeric" value={yazi.adet} placeholder="Sınırsız" onChange={(e) => degistir({ adet: e.target.value })} className={alan} /></label>
          <label className="text-stone-600">Başlangıç<input type="date" value={yazi.baslangic} onChange={(e) => degistir({ baslangic: e.target.value })} className={alan} /></label>
          <BitisAlani enAz={yazi.baslangic} degisti={degistir} />
        </div>
        <label className="flex items-center gap-2"><input type="checkbox" checked={yazi.plus} onChange={(e) => degistir({ plus: e.target.checked })} />Trendyol Plus&apos;a özel</label>
        <button type="button" onClick={kaydet} disabled={bekliyor || !gecerli || (secili !== null && !satirlar.length) || !aralikGecerli(yazi)} className={koyuDugme}>Kuponu kaydet</button>
        {mesaj && <p role="status" className={mesaj.tamam ? "text-green-700" : "text-red-700"}>{mesaj.mesaj}</p>}
      </section>
      <section>
        <h2 className="font-medium">Kupon kullanılan siparişte kâr</h2>
        {secili && !satirlar.length ? <p className="mt-1 text-stone-600">Kupona girecek tasarımları seçin.</p> : !gecerli ? <p className="mt-1 text-stone-600">İndirimi yazın; TL indirimi alt limitten küçük olmalı.</p> : (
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
              {satirlar.map(({ o, fiyat, anahtar, modeller: ayri, tek, birlikte }) => (
                <tr key={anahtar} className="border-t border-stone-100">
                  <td className="px-3 py-1.5 text-left">{o.yukseklik} × {o.en}{ayri && <span className="block max-w-56 whitespace-normal text-stone-500">{ayri}</span>}</td><td className="px-3">{para(fiyat)}</td><td className="px-3">{para(tek.musteri)}</td>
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
