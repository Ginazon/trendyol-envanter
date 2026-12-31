"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import type { KarlilikYorumu } from "@/lib/gemini/karlilik-yorumu";
import { gonder } from "@/lib/indir";
import type { Sonuc } from "../form";
import { acikDugme } from "../kampanya/ortak";
import { ayaraYaz, donemiSil, iadeleriKaydet, reklamRaporuKaydet, siparisleriKaydet } from "./islemler";

const PARCA = 500;

export function Raporlar({ bas, bit, tum, yorumlanir }: { bas: string; bit: string; tum: boolean; yorumlanir: boolean }) {
  const router = useRouter();
  const [is, setIs] = useState<"yukle" | "yorum" | null>(null);
  const [mesaj, setMesaj] = useState<Sonuc>(null);
  const [yorum, setYorum] = useState<(KarlilikYorumu & { donem: string }) | null>(null);
  const donem = `${bas}/${bit}/${tum}`;

  async function calistir(ad: "yukle" | "yorum", yap: () => Promise<string>) {
    setIs(ad);
    setMesaj(null);
    try {
      setMesaj({ tamam: true, mesaj: await yap() });
    } catch (hata) {
      setMesaj({ tamam: false, mesaj: hata instanceof Error ? hata.message : "İşlem yapılamadı." });
    }
    setIs(null);
  }

  const yukle = (dosyalar: FileList | null) =>
    dosyalar?.length && calistir("yukle", async () => {
      // Dosya burada okunur: müşteri bilgileri bu bilgisayardan çıkmaz (K-62).
      const { satisRaporuOku } = await import("@/lib/trendyol/satis-raporu");
      const okunan = [];
      for (const d of dosyalar) {
        try {
          okunan.push(satisRaporuOku(new Uint8Array(await d.arrayBuffer())));
        } catch (e) {
          throw new Error(`${d.name}: ${e instanceof Error ? e.message : "okunamadı."}`);
        }
      }
      const [siparisler, iadeler, reklamlar] = [okunan.flatMap((o) => o.siparisler), okunan.flatMap((o) => o.iadeler), okunan.flatMap((o) => o.reklamlar)];
      const mesajlar: string[] = [];
      const kaydet = async (sonuc: Promise<Sonuc>) => {
        const s = await sonuc;
        if (!s?.tamam) throw new Error([...mesajlar, s?.mesaj].join(" "));
        return s.mesaj;
      };
      // Üst üste binen iki sipariş dosyasında sonraki satır geçerlidir.
      const tekil = [...new Map(siparisler.map((s) => [`${s.paket}|${s.barkod}`, s])).values()];
      for (let i = 0; i < tekil.length; i += PARCA) await kaydet(siparisleriKaydet(tekil.slice(i, i + PARCA)));
      if (tekil.length) mesajlar.push(`${tekil.length} sipariş satırı işlendi.`);
      const tekilIade = [...new Map(iadeler.map((s) => [`${s.siparis_no}|${s.barkod}|${s.iade_tarihi}`, s])).values()];
      for (let i = 0; i < tekilIade.length; i += PARCA) await kaydet(iadeleriKaydet(tekilIade.slice(i, i + PARCA)));
      if (tekilIade.length) mesajlar.push(`${tekilIade.length} iade işlendi.`);
      if (reklamlar.length) mesajlar.push(await kaydet(reklamRaporuKaydet(reklamlar)));
      setYorum(null);
      router.refresh();
      return mesajlar.join(" ") || "Raporlar boş.";
    });
  const yorumla = () =>
    calistir("yorum", async () => {
      const form = new FormData();
      form.set("bas", bas);
      form.set("bit", bit);
      if (tum) form.set("tum", "1");
      setYorum({ ...(await (await gonder("/karlilik/yorum", form)).json()), donem });
      return "Yorum hazır.";
    });

  return (
    <>
      <section className="space-y-3 rounded-md border border-stone-200 bg-white p-4">
        <label className="block font-medium">Sipariş, iade ve reklam raporları (hepsini birlikte seçebilirsiniz)
          <input type="file" accept=".xlsx" multiple disabled={is !== null} className="mt-1 block font-normal" onChange={(e) => yukle(e.currentTarget.files)} />
        </label>
        <p className="text-stone-500">İade raporunu da aynı dönem için yükleyin; Trendyol iade edilen siparişi sipariş raporunda &quot;Teslim Edildi&quot; gösterir. Müşteri adı, adresi, telefonu ve notu okunmaz ve saklanmaz. Aynı sipariş yeniden yüklenirse çoğalmaz, güncellenir.</p>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={yorumla} disabled={is !== null || !yorumlanir} className={acikDugme}>Dönemi yapay zekâ ile yorumla</button>
          {is && <span className="text-stone-500">{is === "yorum" ? "Yorumlanıyor, bir dakikayı bulabilir…" : "Okunuyor…"}</span>}
        </div>
        {mesaj && <p role="status" className={mesaj.tamam ? "text-green-700" : "text-red-700"}>{mesaj.mesaj}</p>}
      </section>
      {yorum?.donem === donem && (
        <section className="space-y-2 rounded-md border border-stone-200 bg-white p-4">
          <h2 className="font-medium">Yapay zekâ yorumu</h2>
          <p>{yorum.ozet}</p>
          <ul className="list-disc space-y-1 pl-5">{yorum.oneriler.map((o) => <li key={o}>{o}</li>)}</ul>
          <p className="text-stone-500">Sayıları sistem hesapladı, yorum yapay zekânındır. Kararı siz verin.</p>
        </section>
      )}
    </>
  );
}

/** Dönemden çıkan değeri fiyat hesabına yazar. */
export function AyarDugmesi({ alan, deger }: { alan: "reklam" | "iade"; deger: number }) {
  const [sonuc, setSonuc] = useState<Sonuc>(null);
  const [bekliyor, baslat] = useTransition();
  return (
    <>
      <button type="button" disabled={bekliyor || sonuc?.tamam} onClick={() => baslat(async () => setSonuc(await ayaraYaz(alan, deger)))} className={acikDugme}>Fiyat hesabına yaz</button>
      {sonuc && <span role="status" className={sonuc.tamam ? "text-green-700" : "text-red-700"}>{sonuc.mesaj}</span>}
    </>
  );
}

/** Seçili dönemin yüklenen kayıtlarını onayla siler. */
export function DonemiSil({ bas, bit, donem, silinecek: s }: { bas: string; bit: string; donem: string; silinecek: { siparis: number; iade: number; reklam: number } }) {
  const [sonuc, setSonuc] = useState<Sonuc>(null);
  const [bekliyor, baslat] = useTransition();
  const ozet = `${s.siparis} sipariş satırı, ${s.iade} iade ve ${s.reklam} reklam raporu`;
  return (
    <div className="flex flex-wrap items-center gap-3">
      {s.siparis + s.iade + s.reklam > 0 && (
        <button type="button" disabled={bekliyor} onClick={() => confirm(`${donem} dönemindeki ${ozet} kalıcı olarak silinsin mi? Eski ve yeni ürünlerin kayıtları birlikte silinir.`) && baslat(async () => setSonuc(await donemiSil(bas, bit)))} className="text-red-700 underline disabled:opacity-50">Bu dönemin kayıtlarını sil ({ozet})</button>
      )}
      {sonuc && <span role="status" className={sonuc.tamam ? "text-green-700" : "text-red-700"}>{sonuc.mesaj}</span>}
    </div>
  );
}
