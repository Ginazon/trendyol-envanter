"use client";

import { useRouter } from "next/navigation";
import { useState } from "react";
import type { KuponKarari, KuponYorumu } from "@/lib/gemini/kupon-yorumu";
import { gonder } from "@/lib/indir";
import { EN_AZ_KULLANIM, indirimPayi, kuponToplamlari } from "@/lib/kupon";
import { para, zaman } from "@/lib/sayi";
import { acikDugme, katmanMetni, tarihYaz, yuzde } from "../ortak";
import type { kuponSatirlari } from "./satirlar";

const renkler: Record<KuponKarari, string> = { tekrarla: "bg-green-50 text-green-800", değiştir: "bg-amber-50 text-amber-800", bırak: "bg-red-50 text-red-700", "veri yetersiz": "bg-stone-100 text-stone-600" };

export function Rapor({ satirlar }: { satirlar: ReturnType<typeof kuponSatirlari> }) {
  const router = useRouter();
  const [is, setIs] = useState<"yukle" | "yorum" | null>(null);
  const [mesaj, setMesaj] = useState<{ tamam: boolean; metin: string } | null>(null);
  const [yorum, setYorum] = useState<KuponYorumu | null>(null);

  async function calistir(ad: "yukle" | "yorum", yap: () => Promise<string>) {
    setIs(ad);
    setMesaj(null);
    try {
      setMesaj({ tamam: true, metin: await yap() });
    } catch (hata) {
      setMesaj({ tamam: false, metin: hata instanceof Error ? hata.message : "İşlem yapılamadı." });
    }
    setIs(null);
  }

  const yukle = (dosyalar: FileList | null) =>
    dosyalar?.length && calistir("yukle", async () => {
      const form = new FormData();
      for (const d of dosyalar) form.append("dosya", d);
      const s: { yeni: number; guncellenen: number; bos: string[] } = await (await gonder("/kampanya/rapor/yukle", form)).json();
      // Kuponlar değişti; eski yorumun numaraları tutmayabilir.
      setYorum(null);
      router.refresh();
      return `${s.guncellenen} kupon güncellendi, ${s.yeni} kupon eklendi.${s.bos.length ? ` Boş rapor: ${s.bos.join(", ")}.` : ""}`;
    });
  const yorumla = () =>
    calistir("yorum", async () => {
      setYorum(await (await gonder("/kampanya/rapor/yorum", new FormData())).json());
      return "Yorum hazır.";
    });

  const kart = ({ p, no, rapor: r, sonuc: s }: (typeof satirlar)[number]) => {
    const y = yorum?.kuponlar.find((k) => k.no === no);
    return (
      <li key={p.id} className="space-y-1 rounded-md border border-stone-200 bg-white p-4">
        <div className="flex flex-wrap items-start justify-between gap-2">
          <p className="font-medium">Kupon {no} · {p.ad}: {p.katman && katmanMetni(p.katman)}</p>
          {y && <span className={`rounded px-2 py-0.5 ${renkler[y.karar]}`}>{y.karar}</span>}
        </div>
        <p className="text-stone-600">{[`${tarihYaz(p.baslangic)} – ${tarihYaz(p.bitis)}`, p.ayrinti.kapsam, r.durum].filter(Boolean).join(" · ")}</p>
        <p>
          {[
            `${r.kullanilan}${r.limit ? ` / ${r.limit}` : ""} kullanım`, r.toplanan !== null && `${r.toplanan} toplandı`, r.takipci !== null && `${r.takipci} takipçi`, r.yorum !== null && `${r.yorum} yorum`,
            `${r.siparis} sipariş`, `ciro ${para(r.ciro)} TL`, `kupona giden ${para(r.harcanan)} TL${r.ciro > 0 ? ` (${yuzde(indirimPayi(r))})` : ""}`,
          ].filter(Boolean).join(" · ")}
        </p>
        {r.kullanilan > 0 && r.kullanilan < EN_AZ_KULLANIM && <p className="text-stone-500">Sonuç çıkarmak için az: en az {EN_AZ_KULLANIM} kullanım bekleyin.</p>}
        {s && <p className={s.kar < 0 ? "text-red-700" : "text-stone-900"}>Tahmini net kâr {para(s.kar)} TL{s.basaBas !== null && <>. Kuponun kendini ödemesi için siparişlerin en az {yuzde(s.basaBas)} kadarı kupon sayesinde gelmiş olmalı.</>}</p>}
        {s && <p className="text-stone-500">Ortalama satış {para(s.ortalama)} TL olduğu için {s.olcu} kanvas maliyetiyle hesaplandı; kanvas dışı satışlarda tutmaz.</p>}
        {y && <p>{y.gerekce}</p>}
        {p.ayrinti.raporZamani && <p className="text-stone-500">Rapor: {zaman(p.ayrinti.raporZamani)}</p>}
      </li>
    );
  };
  const kullanilmis = satirlar.some((s) => s.rapor.kullanilan > 0);
  return (
    <div className="mt-6 space-y-6 text-sm">
      <section className="space-y-3 rounded-md border border-stone-200 bg-white p-4">
        <label className="block font-medium">Kupon raporları (dördünü birlikte seçebilirsiniz)
          <input type="file" accept=".xlsx" multiple disabled={is !== null} className="mt-1 block font-normal" onChange={(e) => yukle(e.currentTarget.files)} />
        </label>
        <div className="flex flex-wrap items-center gap-3">
          <button type="button" onClick={yorumla} disabled={is !== null || !kullanilmis} className={acikDugme}>Yapay zekâ ile yorumla</button>
          {!kullanilmis && <span className="text-stone-500">Kullanılmış kupon olunca açılır.</span>}
          {is && <span className="text-stone-500">{is === "yorum" ? "Yorumlanıyor, bir dakikayı bulabilir…" : "Okunuyor…"}</span>}
        </div>
        {mesaj && <p role="status" className={mesaj.tamam ? "text-green-700" : "text-red-700"}>{mesaj.metin}</p>}
      </section>

      {yorum && (
        <section className="space-y-2 rounded-md border border-stone-200 bg-white p-4">
          <h2 className="font-medium">Yapay zekâ yorumu</h2>
          <p>{yorum.ozet}</p>
          <ul className="list-disc space-y-1 pl-5">{yorum.oneriler.map((o) => <li key={o}>{o}</li>)}</ul>
          <p className="text-stone-500">Sayıları sistem hesapladı, yorum yapay zekânındır. Kararı siz verin.</p>
        </section>
      )}

      {satirlar.length > 0 && <p className="text-stone-600">Kâr yalnızca bir kanvas tasarımına özel açılmış kuponda tahmin edilir. Mağaza genelindeki kuponla hangi ürünün satıldığı raporda yazmaz.</p>}
      {!satirlar.length ? <p className="text-stone-600">Henüz kupon sonucu yok. Trendyol&apos;da kupon açıp kullanılmaya başlayınca raporları indirip yükleyin.</p> : (
        <>
          <section>
            <h2 className="font-medium">Türlere göre toplam</h2>
            <div className="mt-2 overflow-x-auto rounded-md border border-stone-200 bg-white">
              <table className="w-full whitespace-nowrap text-right">
                <thead className="border-b border-stone-200 text-stone-500"><tr>{["Kupon türü", "Kupon", "Kullanım", "Ciro", "Kupona giden", "Ciroya oranı", "Takipçi", "Takipçi başına"].map((b, i) => <th key={b} className={`px-3 py-2 font-normal ${i ? "" : "text-left"}`}>{b}</th>)}</tr></thead>
                <tbody>
                  {kuponToplamlari(satirlar.map((s) => ({ ad: s.p.ad, rapor: s.rapor }))).map((t) => (
                    <tr key={t.ad} className="border-t border-stone-100">
                      <td className="px-3 py-1.5 text-left">{t.ad}</td><td className="px-3">{t.kupon}</td><td className="px-3">{t.kullanilan}</td><td className="px-3">{para(t.ciro)}</td><td className="px-3">{para(t.harcanan)}</td>
                      <td className="px-3">{yuzde(indirimPayi(t))}</td><td className="px-3">{t.takipci || "—"}</td><td className="px-3">{t.takipci ? `${para(t.harcanan / t.takipci)} TL` : "—"}</td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </section>
          <ul className="space-y-3">{satirlar.filter((s) => s.rapor.kullanilan > 0).map(kart)}</ul>
          {satirlar.some((s) => !s.rapor.kullanilan) && (
            <details>
              <summary className="cursor-pointer text-stone-600">Hiç kullanılmamış kuponlar ({satirlar.filter((s) => !s.rapor.kullanilan).length})</summary>
              <ul className="mt-3 space-y-3">{satirlar.filter((s) => !s.rapor.kullanilan).map(kart)}</ul>
            </details>
          )}
        </>
      )}
    </div>
  );
}
