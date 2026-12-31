"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { type FiyatAyari, karHesapla } from "@/lib/fiyat";
import type { OlcuVerisi } from "@/lib/fiyat-verisi";
import { giderBul } from "@/lib/kampanya";
import { type Tarife, tarifeOku } from "@/lib/kargo-tarifesi";
import { para } from "@/lib/sayi";
import type { Sonuc } from "../form";
import { tarifeKaydet } from "./islemler";

/** Trendyol'un kargo fiyatları PDF'ini okur, farkı gösterir; onaylanınca kaydeder. */
export function KargoYukle({ ayar, olculer, gecerli, bugun }: { ayar: FiyatAyari; olculer: OlcuVerisi[]; gecerli: string | null; bugun: string }) {
  const router = useRouter();
  const [tarife, setTarife] = useState<Tarife | null>(null);
  const [tarih, setTarih] = useState("");
  const [sonuc, setSonuc] = useState<Sonuc>(null);
  const [okunuyor, setOkunuyor] = useState(false);
  const [bekliyor, baslat] = useTransition();

  async function sec(girdi: HTMLInputElement) {
    const dosya = girdi.files?.[0];
    girdi.value = "";
    if (!dosya) return;
    setTarife(null);
    setSonuc(null);
    setOkunuyor(true);
    try {
      const { pdfYazilari } = await import("@/lib/pdf");
      const t = tarifeOku(await pdfYazilari(dosya));
      setTarife(t);
      setTarih(t.gecerlilik ?? "");
    } catch (e) {
      setSonuc({ tamam: false, mesaj: e instanceof Error && e.name === "Error" ? e.message : "PDF açılamadı; Trendyol'dan indirdiğiniz dosyayı seçin." });
    }
    setOkunuyor(false);
  }

  const satirlar = !tarife ? [] : olculer.map((o) => {
    const ucret = (firma: string) => tarife.satirlar.find((s) => s.firma === firma && s.desi === o.desi)?.ucret ?? null;
    const yeniOlcu = { ...o, tarife: { TEX: ucret("TEX"), Aras: ucret("Aras") } };
    const kar = (x: OlcuVerisi) => {
      const gider = giderBul(x, x.istisna.komisyon ?? ayar.komisyon, ayar);
      return gider && x.fiyat !== null ? karHesapla(x.fiyat, gider, ayar).kar : null;
    };
    return { o, eski: o.tarife[ayar.firma], yeni: yeniOlcu.tarife[ayar.firma], eskiKar: kar(o), yeniKar: kar(yeniOlcu) };
  });
  const degisen = satirlar.filter((s) => s.eski !== s.yeni).length;
  const elle = olculer.filter((o) => o.istisna.kargo !== null).length;
  const kaydet = () => baslat(async () => {
    const s = await tarifeKaydet(tarih, tarife!.satirlar);
    setSonuc(s);
    if (s?.tamam) {
      setTarife(null);
      router.refresh();
    }
  });

  return (
    <div className="mb-4 space-y-3 border-b border-stone-200 pb-4 text-sm">
      <label className="block">Yeni tarifeyi yükle (Trendyol&apos;un güncel kargo fiyatları PDF&apos;i)
        <input type="file" accept="application/pdf,.pdf" disabled={okunuyor || bekliyor} className="mt-1 block" onChange={(e) => sec(e.currentTarget)} />
      </label>
      {okunuyor && <p className="text-stone-500">Okunuyor…</p>}
      {tarife && (
        <>
          <p>{degisen ? `${satirlar.length} ölçüden ${degisen} tanesinin ${ayar.firma} kargosu değişiyor.` : `Ölçülerinizin ${ayar.firma} kargosu değişmiyor.`}</p>
          <div className="max-h-80 overflow-auto rounded border border-stone-200">
            <table className="w-full whitespace-nowrap text-right">
              <thead className="text-stone-500"><tr>{["Ölçü", "Desi", "Kargo", "Net kâr"].map((b, i) => <th key={b} className={`px-2 py-1 font-normal ${i ? "" : "text-left"}`}>{b}</th>)}</tr></thead>
              <tbody>
                {satirlar.map(({ o, eski, yeni, eskiKar, yeniKar }) => (
                  <tr key={o.id} className="border-t border-stone-100">
                    <td className="px-2 py-1 text-left">{o.yukseklik} × {o.en}</td>
                    <td className="px-2">{o.desi}</td>
                    <td className="px-2">{eski === yeni ? para(yeni) : <>{para(eski)} → <b>{para(yeni)}</b></>}</td>
                    <td className={`px-2 ${yeniKar !== null && yeniKar < 0 ? "text-red-700" : ""}`}>{eskiKar === yeniKar ? para(yeniKar) : <>{para(eskiKar)} → <b>{para(yeniKar)}</b></>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
          {elle > 0 && <p className="text-amber-800">{elle} ölçünün kargosu elle yazılmış; tarife onları değiştirmez. Fiyat ve kâr sayfasından kontrol edin.</p>}
          <label className="block">Geçerlilik başlangıcı
            <input type="date" value={tarih} onChange={(e) => setTarih(e.target.value)} className="ml-2 rounded border border-stone-300 px-2 py-1" />
          </label>
          {tarih > bugun && <p className="text-amber-800">Bu tarife henüz başlamadı. Kaydederseniz hesaplar hemen yeni fiyatla yapılır; isterseniz o gün yükleyin.</p>}
          {gecerli && tarih && tarih < gecerli && <p className="text-amber-800">Bu dosya kayıtlı tarifeden daha eski.</p>}
          <button type="button" disabled={!tarih || bekliyor} onClick={kaydet} className="rounded-md bg-stone-900 px-3 py-2 font-medium text-white hover:bg-stone-700 disabled:opacity-50">{bekliyor ? "Kaydediliyor…" : "Yeni tarifeyi kaydet"}</button>
        </>
      )}
      {sonuc && <p role="status" className={sonuc.tamam ? "text-green-700" : "text-red-700"}>{sonuc.mesaj}</p>}
    </div>
  );
}
