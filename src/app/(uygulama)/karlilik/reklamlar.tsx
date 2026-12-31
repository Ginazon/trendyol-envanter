"use client";

import { useState, useTransition } from "react";
import { REKLAM_TURLERI, type ReklamTuru } from "@/lib/karlilik";
import type { KarlilikVerisi } from "@/lib/karlilik-verisi";
import { para, zaman } from "@/lib/sayi";
import { Form, type Sonuc } from "../form";
import { alan, tarihYaz } from "../kampanya/ortak";
import { reklamBitisi, reklamKaydet, reklamSil } from "./islemler";

const renkler: Record<string, string> = { kârlı: "bg-green-50 text-green-800", zarar: "bg-red-50 text-red-700" };
const turler = Object.entries(REKLAM_TURLERI) as [ReklamTuru, string][];

export function Reklamlar({ reklamlar }: { reklamlar: KarlilikVerisi["reklamlar"] }) {
  const [mesaj, setMesaj] = useState<Sonuc>(null);
  const [bekliyor, baslat] = useTransition();
  const yap = (is: () => Promise<Sonuc>) => baslat(async () => setMesaj(await is()));

  const kart = (r: (typeof reklamlar)[number]) => (
    <li key={r.id} className="space-y-1 rounded-md border border-stone-200 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <p className="font-medium">{r.ad}</p>
        <span className="flex items-center gap-3">
          {r.sonuc && <span className={`rounded px-2 py-0.5 ${renkler[r.sonuc.karar] ?? "bg-stone-100 text-stone-600"}`}>{r.sonuc.karar}</span>}
          <button type="button" disabled={bekliyor} onClick={() => confirm(`"${r.ad}" kaydı silinsin mi?`) && yap(() => reklamSil(r.id))} className="text-red-700 underline disabled:opacity-50">Sil</button>
        </span>
      </div>
      <p className="text-stone-600">{[REKLAM_TURLERI[r.tur], `${tarihYaz(r.baslangic)} – ${r.bitis || r.rapor ? tarihYaz(r.sonGun) : "sürüyor"}`, r.rapor?.durum, r.butce !== null && `bütçe ${para(r.butce)} TL`].filter(Boolean).join(" · ")}</p>
      {r.rapor && r.sonuc ? (
        <>
          <p>
            {[
              `harcama ${para(r.rapor.harcanan)} TL`, r.rapor.tiklama !== null && `${r.rapor.tiklama.toLocaleString("tr-TR")} tıklama`, `${r.rapor.satis} satış`, `ciro ${para(r.rapor.ciro)} TL`,
              r.sonuc.getiri !== null && `1 TL'ye ${para(r.sonuc.getiri)} TL satış`, r.sonuc.satisBasina !== null && `satış başına ${para(r.sonuc.satisBasina)} TL`,
            ].filter(Boolean).join(" · ")}
          </p>
          {r.sonuc.kar !== null && r.rapor.harcanan > 0 && <p>Reklam düşüldükten sonra tahmini kâr {para(r.sonuc.kar)} TL.</p>}
          {r.donemde > 0 && <p className="text-stone-600">Seçili döneme yazılan harcama: {para(r.donemde)} TL</p>}
        </>
      ) : <p className="text-stone-600">Rapor bekliyor; harcaması henüz hesaba girmedi.</p>}
      {r.aciklama && <p className="text-stone-600">{r.aciklama}</p>}
      {!r.bitis && r.rapor && r.rapor.harcanan > 0 && (
        <label className="flex flex-wrap items-center gap-2 text-stone-600">Raporda bitiş tarihi yok; son gün günlük bütçeden tahmin edildi. Doğrusunu biliyorsanız seçin:
          <input type="date" min={r.baslangic} disabled={bekliyor} onBlur={(e) => { const v = e.target.value; if (v) yap(() => reklamBitisi(r.id, v)); }} className="rounded border border-stone-300 bg-white px-2 py-1" />
        </label>
      )}
      {r.rapor_zamani && <p className="text-stone-500">Rapor: {zaman(r.rapor_zamani)}</p>}
    </li>
  );
  const onde = reklamlar.filter((r) => !r.rapor || r.donemde > 0);
  const diger = reklamlar.filter((r) => r.rapor && r.donemde <= 0);
  return (
    <section className="space-y-3">
      <h2 className="font-medium">Reklamlar</h2>
      <details className="rounded-md border border-stone-200 bg-white p-4">
        <summary className="cursor-pointer font-medium">Açtığım reklamı kaydet</summary>
        <div className="mt-3">
          <p className="mb-3 text-stone-600">Reklam adını Trendyol&apos;daki gibi yazın; rapor yüklenince bu kayıtla eşleşir.</p>
          <Form islem={reklamKaydet} dugmeler={[{ ad: "Reklamı kaydet" }]}>
            <div className="grid gap-3 sm:grid-cols-3">
              <label className="text-stone-600">Reklam adı<input name="ad" required maxLength={200} className={alan} /></label>
              <label className="text-stone-600">Türü<select name="tur" defaultValue="urun" className={alan}>{turler.map(([k, ad]) => <option key={k} value={k}>{ad}</option>)}</select></label>
              <label className="text-stone-600">Toplam bütçe (TL)<input name="butce" inputMode="decimal" className={alan} /></label>
              <label className="text-stone-600">Başlangıç<input type="date" name="baslangic" required className={alan} /></label>
              <label className="text-stone-600">Bitiş (süresizse boş)<input type="date" name="bitis" className={alan} /></label>
              <label className="text-stone-600">Not (hangi ürünler, neden)<input name="aciklama" maxLength={500} className={alan} /></label>
            </div>
          </Form>
        </div>
      </details>
      {mesaj && <p role="status" className={mesaj.tamam ? "text-green-700" : "text-red-700"}>{mesaj.mesaj}</p>}
      {onde.length > 0 ? <ul className="space-y-3">{onde.map(kart)}</ul> : <p className="text-stone-600">Seçili dönemde harcaması olan reklam yok.</p>}
      {diger.length > 0 && (
        <details>
          <summary className="cursor-pointer text-stone-600">Diğer dönemlerdeki reklamlar ({diger.length})</summary>
          <ul className="mt-3 space-y-3">{diger.map(kart)}</ul>
        </details>
      )}
    </section>
  );
}
