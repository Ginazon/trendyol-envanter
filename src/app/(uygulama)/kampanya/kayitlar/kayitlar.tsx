"use client";

import { useState, useTransition } from "react";
import { bittiMi, type Karar, type Promosyon, SURESIZ, temizTarih } from "@/lib/kampanya";
import { para } from "@/lib/sayi";
import type { Sonuc } from "../../form";
import { type Bitis, BitisAlani } from "../bitis-alani";
import { bitisDegistir, kararVer, promosyonSil } from "../islemler";
import { acikDugme, donemYaz, katmanMetni, tarihYaz } from "../ortak";

const turler = { kampanya: "Kampanya", kupon: "Kupon", teklif: "Teklif" };
const kuponKararlari: [Karar, string][] = [["bekliyor", "Henüz açmadım"], ["katildi", "Açtım"], ["katilmadi", "Vazgeçtim"]];
const kararlar: [Karar, string][] = [["bekliyor", "Karar bekliyor"], ["katildi", "Katıldım"], ["katilmadi", "Katılmadım"]];

function BitisDuzelt({ p, bekliyor, kaydet }: { p: Promosyon; bekliyor: boolean; kaydet: (b: Bitis) => void }) {
  const [yeni, setYeni] = useState<Bitis | null>(null);
  return (
    <details className="my-1">
      <summary className="cursor-pointer text-stone-600">Bitişi düzelt</summary>
      <div className="mt-2 max-w-sm space-y-2">
        <BitisAlani ilk={{ bitis: p.bitis >= SURESIZ ? "" : p.bitis, bitisSaati: p.ayrinti.bitisSaati ?? null }} enAz={p.baslangic} degisti={setYeni} />
        <button type="button" disabled={bekliyor || !yeni?.bitis} onClick={() => yeni && kaydet(yeni)} className={acikDugme}>Bitişi kaydet</button>
      </div>
    </details>
  );
}

export function Kayitlar({ promosyonlar, simdi }: { promosyonlar: Promosyon[]; simdi: string }) {
  const [mesaj, setMesaj] = useState<Sonuc>(null);
  const [bekliyor, baslat] = useTransition();
  const yap = (is: () => Promise<Sonuc>) => baslat(async () => setMesaj(await is()));
  const donem = (p: Promosyon) => (bittiMi(p, simdi) ? "Bitti" : p.baslangic > simdi.slice(0, 10) ? "Başlamadı" : "Sürüyor");

  const guncel = promosyonlar.filter((p) => !bittiMi(p, simdi));
  const biten = promosyonlar.filter((p) => bittiMi(p, simdi));
  const satir = (p: Promosyon) => (
    <li key={p.id} className="rounded-md border border-stone-200 bg-white p-4">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <p className="font-medium">{p.ad}</p>
          <p className="text-stone-600">{turler[p.tur]} · {donemYaz(p)} · {donem(p)}{p.trendyol_id && ` · No ${p.trendyol_id}`}</p>
          <p className="text-stone-600">
            {[p.katman && katmanMetni(p.katman), p.ayrinti.kapsam ?? `${p.urunler.length} ürün`, p.ayrinti.adet && `${p.ayrinti.adet} adet`, p.ayrinti.plus && "Plus'a özel"].filter(Boolean).join(" · ")}
          </p>
          <BitisDuzelt key={`${p.bitis}${p.ayrinti.bitisSaati}`} p={p} bekliyor={bekliyor} kaydet={(b) => yap(() => bitisDegistir(p.id, b.bitis, b.bitisSaati))} />
          {p.karar === "katildi" && <p className="text-stone-500">{p.tur === "kupon" ? `Kupon, son 10 günün en düşük fiyatını etkilemez.${p.bitis >= SURESIZ ? " Trendyol'da iptal ederseniz bitişi düzeltin." : ""}` : `Bu ürünlerin normal fiyatı ${tarihYaz(temizTarih(p.bitis))} gününden itibaren yeniden önceki fiyat sayılabilir.`}</p>}
        </div>
        <div className="flex items-center gap-2">
          <select aria-label={`${p.ad} kararı`} value={p.karar} disabled={bekliyor} onChange={(e) => yap(() => kararVer(p.id, e.target.value as Karar))} className="rounded border border-stone-300 bg-white px-2 py-1.5">
            {(p.tur === "kupon" ? kuponKararlari : kararlar).map(([k, ad]) => <option key={k} value={k}>{ad}</option>)}
          </select>
          <button type="button" disabled={bekliyor} onClick={() => confirm(`"${p.ad}" kaydı silinsin mi?`) && yap(() => promosyonSil(p.id))} className="text-red-700 underline disabled:opacity-50">Sil</button>
        </div>
      </div>
      {p.urunler.length > 0 && (
        <details className="mt-2">
          <summary className="cursor-pointer text-stone-600">Ürünler ({p.urunler.length})</summary>
          <ul className="mt-1 space-y-0.5">{p.urunler.map((u) => <li key={u.barkod}>{u.barkod}: {para(u.fiyat)} TL, müşteri {para(u.musteri)} TL öder</li>)}</ul>
        </details>
      )}
    </li>
  );

  if (!promosyonlar.length) return <p className="mt-6 text-sm text-stone-600">Henüz kayıt yok. Katılım Excel&apos;i indirdiğinizde, kupon veya teklif kaydettiğinizde burada görünür.</p>;
  return (
    <div className="mt-6 space-y-3 text-sm">
      {mesaj && !mesaj.tamam && <p role="alert" className="text-red-700">{mesaj.mesaj}</p>}
      <ul className="space-y-3">{guncel.map(satir)}</ul>
      {biten.length > 0 && (
        <details open={!guncel.length}>
          <summary className="cursor-pointer text-stone-600">Bitenler ({biten.length})</summary>
          <ul className="mt-3 space-y-3">{biten.map(satir)}</ul>
        </details>
      )}
    </div>
  );
}
