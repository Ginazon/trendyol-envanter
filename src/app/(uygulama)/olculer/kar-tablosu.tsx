"use client";

import { Fragment, useState } from "react";
import { FIRMALAR, type FiyatAyari, gerekenFiyat, karHesapla, vitrinFiyati } from "@/lib/fiyat";
import type { OlcuVerisi } from "@/lib/fiyat-verisi";
import { para, sayiOku } from "@/lib/sayi";
import { Form } from "../form";
import { fiyatlariKaydet } from "./islemler";

const yaz = (n: number | null) => (n === null ? "" : String(n).replace(".", ","));
const yuzde = (n: number | null) => (n === null ? "—" : `%${n.toLocaleString("tr-TR", { maximumFractionDigits: 1 })}`);
const alan = "rounded border border-stone-300 bg-white px-2 py-1 text-right";

const ayarAlanlari = [
  ["hedef", "Hedef kâr (maliyetin %'si)"], ["asgari", "Asgari kâr (maliyetin %'si)"], ["komisyon", "Komisyon (%)"], ["hizmet", "Hizmet bedeli (TL, KDV dahil)"],
  ["reklam", "Reklam payı (TL, adet başına)"], ["iade", "Beklenen iade (%)"], ["stopaj", "Stopaj (%)"], ["kdv", "KDV (%)"],
] as const;
type AyarYazilari = Record<(typeof ayarAlanlari)[number][0], string>;
type SatirYazilari = { maliyet: string; fiyat: string; kargo: string; komisyon: string };

export function KarTablosu({ ayar: ilk, olculer }: { ayar: FiyatAyari; olculer: OlcuVerisi[] }) {
  const [firma, setFirma] = useState(ilk.firma);
  const [yazilar, setYazilar] = useState(() => Object.fromEntries(ayarAlanlari.map(([k]) => [k, yaz(ilk[k])])) as AyarYazilari);
  const [satirlar, setSatirlar] = useState<Record<string, SatirYazilari>>(() =>
    Object.fromEntries(olculer.map((o) => [o.id, { maliyet: yaz(o.maliyet), fiyat: yaz(o.fiyat), kargo: yaz(o.istisna.kargo), komisyon: yaz(o.istisna.komisyon) }])));
  const [acik, setAcik] = useState<string | null>(null);

  const oku = (k: keyof AyarYazilari) => sayiOku(yazilar[k]) ?? null;
  const ayar: FiyatAyari = { firma, hizmet: oku("hizmet") ?? 0, komisyon: oku("komisyon") ?? 0, kdv: oku("kdv") ?? 0, stopaj: oku("stopaj") ?? 0, iade: oku("iade") ?? 0, reklam: oku("reklam") ?? 0, hedef: oku("hedef"), asgari: oku("asgari") };
  const degistir = (id: string, yeni: Partial<SatirYazilari>) => setSatirlar((s) => ({ ...s, [id]: { ...s[id], ...yeni } }));

  const hesaplar = olculer.map((o) => {
    const y = satirlar[o.id];
    const [maliyet, fiyat] = [sayiOku(y.maliyet) ?? null, sayiOku(y.fiyat) ?? null];
    const kargo = sayiOku(y.kargo) ?? o.tarife[firma];
    if (maliyet === null || kargo === null) return { o, y, h: null, basaBas: null, asgari: null, hedef: null };
    const gider = { maliyet, kargo, komisyon: sayiOku(y.komisyon) ?? ayar.komisyon };
    const gereken = (oran: number | null) => (oran === null ? null : gerekenFiyat(oran, gider, ayar));
    const hedef = gereken(ayar.hedef);
    return { o, y, h: fiyat === null ? null : karHesapla(fiyat, gider, ayar), basaBas: gereken(0), asgari: gereken(ayar.asgari), hedef: hedef === null ? null : vitrinFiyati(hedef) };
  });
  const renk = (oran: number | null) =>
    oran === null ? "" : oran < (ayar.asgari ?? 0) ? "text-red-700" : ayar.hedef !== null && oran < ayar.hedef ? "text-amber-700" : "text-green-700";
  const altinda = ayar.hedef === null ? 0 : hesaplar.filter((x) => x.h?.maliyetOrani != null && x.h.maliyetOrani < ayar.hedef!).length;

  function hedefleriYaz() {
    setSatirlar((s) => ({ ...s, ...Object.fromEntries(hesaplar.flatMap((x) => (x.hedef === null ? [] : [[x.o.id, { ...s[x.o.id], fiyat: yaz(x.hedef) }]]))) }));
  }

  return (
    <div className="mt-6 text-sm">
      <Form islem={fiyatlariKaydet} dugmeler={[{ ad: "Kaydet" }]}>
        <section className="rounded-md border border-stone-200 bg-white p-4">
          <div className="grid items-end gap-3 sm:grid-cols-2 lg:grid-cols-4">
            {ayarAlanlari.map(([k, ad]) => (
              <label key={k} className="block text-stone-600">{ad}
                <input name={k} inputMode="decimal" value={yazilar[k]} onChange={(e) => setYazilar({ ...yazilar, [k]: e.target.value })} className={`${alan} mt-1 block w-full text-stone-900`} />
              </label>
            ))}
            <label className="block text-stone-600">Kargo firması
              <select name="firma" value={firma} onChange={(e) => setFirma(FIRMALAR.find((f) => f === e.target.value)!)} className="mt-1 block w-full rounded border border-stone-300 bg-white px-2 py-1 text-stone-900">
                {FIRMALAR.map((f) => <option key={f}>{f}</option>)}
              </select>
            </label>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-3">
            <button type="button" disabled={ayar.hedef === null} onClick={hedefleriYaz} className="rounded-md border border-stone-300 px-3 py-2 font-medium hover:bg-stone-100 disabled:opacity-50">Bütün fiyatları hedefe göre doldur</button>
            <span className="text-stone-600">{ayar.hedef === null ? "Önce hedef kârı yazın." : altinda ? `${altinda} ölçü hedefin altında.` : "Bütün ölçüler hedefi tutturuyor."}</span>
          </div>
        </section>
        <p className="mt-4 text-stone-600">Komisyon ve kargo sütunları KDV hariçtir. Bütün kesintiler için ölçünün adına basın.</p>
        <div className="mt-2 overflow-x-auto rounded-md border border-stone-200 bg-white">
          <table className="w-full whitespace-nowrap text-right">
            <thead className="border-b border-stone-200 text-stone-500">
              <tr>{["Ölçü", "Maliyet", "Satış fiyatı", "Komisyon", "Net kâr", "Maliyete göre", "Satışa göre", "Başa baş", "Asgari fiyat", "Hedef fiyat", "TEX / Aras"].map((b, i) => <th key={b} className={`px-2 py-2 font-normal ${i ? "" : "text-left"}`}>{b}</th>)}</tr>
            </thead>
            <tbody>
              {hesaplar.map(({ o, y, h, basaBas, asgari, hedef }, i) => {
                const ad = `${o.yukseklik} × ${o.en}`;
                const detay = acik === o.id;
                return (
                  <Fragment key={o.id}>
                    {o.seri !== olculer[i - 1]?.seri && <tr className="bg-stone-50"><td colSpan={11} className="px-2 py-1 text-left font-medium">{o.seri} serisi</td></tr>}
                    <tr className="border-t border-stone-100">
                      <td className="px-2 py-1 text-left"><button type="button" aria-expanded={detay} onClick={() => setAcik(detay ? null : o.id)} className="underline decoration-dotted">{ad}</button></td>
                      <td className="px-2"><input name={`maliyet-${o.id}`} inputMode="decimal" value={y.maliyet} aria-label={`${ad} maliyet`} onChange={(e) => degistir(o.id, { maliyet: e.target.value })} className={`${alan} w-20`} /></td>
                      <td className="px-2"><input name={`fiyat-${o.id}`} inputMode="decimal" value={y.fiyat} aria-label={`${ad} satış fiyatı`} onChange={(e) => degistir(o.id, { fiyat: e.target.value })} className={`${alan} w-24`} /></td>
                      <td className="px-2 text-stone-600">{para(h?.komisyonGideri ?? null)}</td>
                      <td className={`px-2 font-medium ${renk(h?.maliyetOrani ?? null)}`}>{para(h?.kar ?? null)}</td>
                      <td className={`px-2 ${renk(h?.maliyetOrani ?? null)}`}>{yuzde(h?.maliyetOrani ?? null)}</td>
                      <td className="px-2">{yuzde(h?.satisOrani ?? null)}</td>
                      <td className="px-2">{para(basaBas)}</td>
                      <td className="px-2">{para(asgari)}</td>
                      <td className="px-2">{hedef === null ? "—" : <button type="button" title="Satış fiyatına yaz" onClick={() => degistir(o.id, { fiyat: yaz(hedef) })} className="underline decoration-dotted">{para(hedef)}</button>}</td>
                      <td className="px-2 text-stone-500">{FIRMALAR.map((f, j) => <span key={f}>{j > 0 && " / "}<span className={f === firma ? "font-medium text-stone-900" : ""}>{para(o.tarife[f])}</span></span>)}</td>
                    </tr>
                    {/* Kapalıyken de formda kalır; yoksa kaydedince elle girilen değerler silinirdi. */}
                    <tr hidden={!detay} className="bg-stone-50">
                      <td colSpan={11} className="whitespace-normal px-4 py-3 text-left">
                        <div className="flex flex-wrap items-start gap-6">
                          {h && (
                            <dl className="grid grid-cols-[auto_auto] gap-x-6 gap-y-0.5">
                              {([["Net satış (KDV hariç)", h.netSatis], ["− Komisyon (KDV hariç)", h.komisyonGideri], ["− Kargo (KDV hariç)", h.kargo], ["− Hizmet bedeli (KDV hariç)", h.hizmet], ["− Maliyet", h.maliyet], ["− İade payı", h.iadePayi], ["− Reklam payı", h.reklam], ["= Net kâr (gelir vergisi öncesi)", h.kar], ["Stopaj (kârdan düşülmez)", h.stopaj], ["Trendyol'un kestiği komisyon (KDV dahil)", h.komisyonKdvli], ["Hesaba geçen tutar", h.hesabaGecen]] as const).map(([k, v]) => (
                                <Fragment key={k}><dt className={k.startsWith("=") ? "font-medium" : "text-stone-600"}>{k}</dt><dd className={`text-right ${k.startsWith("=") ? "font-medium" : ""}`}>{para(v)}</dd></Fragment>
                              ))}
                            </dl>
                          )}
                          <div className="space-y-2">
                            <p className="text-stone-600">Paket {o.desi} desi. Boş bırakırsanız tarife ve genel komisyon geçerlidir.</p>
                            <label className="block">Bu ölçünün kargosu (TL, KDV hariç) <input name={`kargo-${o.id}`} inputMode="decimal" value={y.kargo} placeholder={yaz(o.tarife[firma])} onChange={(e) => degistir(o.id, { kargo: e.target.value })} className={`${alan} w-24`} /></label>
                            <label className="block">Bu ölçünün komisyonu (%) <input name={`komisyon-${o.id}`} inputMode="decimal" value={y.komisyon} placeholder={yaz(ayar.komisyon)} onChange={(e) => degistir(o.id, { komisyon: e.target.value })} className={`${alan} w-24`} /></label>
                          </div>
                        </div>
                      </td>
                    </tr>
                  </Fragment>
                );
              })}
            </tbody>
          </table>
        </div>
      </Form>
    </div>
  );
}
