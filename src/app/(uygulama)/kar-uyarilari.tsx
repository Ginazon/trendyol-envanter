import Link from "next/link";
import { karHesapla, satisFiyati } from "@/lib/fiyat";
import { fiyatVerisi } from "@/lib/fiyat-verisi";
import type { oturumZorunlu } from "@/lib/oturum";
import { para } from "@/lib/sayi";

type Varyant = { barkod: string; istisna_fiyat: number | null; trendyol_komisyon: number | null; olcu_id: string };

/** Kârı hedefin altına düşen ölçüler ile fiyatı veya komisyonu ölçüsünden farklı varyantlar. */
export async function KarUyarilari({ supabase }: { supabase: Awaited<ReturnType<typeof oturumZorunlu>>["supabase"] }) {
  const veri = await fiyatVerisi(supabase);
  if (!veri) return <p role="alert" className="mt-8 text-sm text-red-700">Kâr bilgileri okunamadı.</p>;
  const { ayar, olculer } = veri;
  if (!olculer.length) return null;
  const { hedef } = ayar;
  const { data, error } = await supabase
    .from("varyantlar").select("barkod, istisna_fiyat, trendyol_komisyon, olcu_id")
    .not("olcu_id", "is", null).or(`istisna_fiyat.not.is.null,trendyol_komisyon.neq.${ayar.komisyon}`).order("barkod").limit(1000);

  const satir = (o: (typeof olculer)[number], ad: string, fiyat: number | null, komisyon: number) => {
    const kargo = o.istisna.kargo ?? o.tarife[ayar.firma];
    if (fiyat === null || o.maliyet === null || kargo === null) return [];
    const { kar, maliyetOrani } = karHesapla(fiyat, { maliyet: o.maliyet, kargo, komisyon }, ayar);
    return maliyetOrani !== null && maliyetOrani < (hedef ?? 0) ? [{ ad, fiyat, kar, oran: maliyetOrani }] : [];
  };
  const dusuk = [
    ...olculer.flatMap((o) => satir(o, `${o.yukseklik} × ${o.en} cm`, o.fiyat, o.istisna.komisyon ?? ayar.komisyon)),
    ...((data ?? []) as Varyant[]).flatMap((v) => {
      const o = olculer.find((x) => x.id === v.olcu_id);
      return o ? satir(o, v.barkod, satisFiyati({ istisna_fiyat: v.istisna_fiyat, olcu: o }), o.istisna.komisyon ?? v.trendyol_komisyon ?? ayar.komisyon) : [];
    }),
  ].toSorted((a, b) => a.oran - b.oran);
  return (
    <section className="mt-8">
      <h2 className="font-medium">{hedef === null ? "Zarar eden ölçüler" : `Kâr hedefinin (%${hedef.toLocaleString("tr-TR")}) altında`}</h2>
      {hedef === null && <p className="mt-1 text-sm text-stone-600">Hedef kâr girilmedi; <Link href="/olculer" className="underline">Fiyat ve kâr</Link> sayfasından yazın.</p>}
      {error && <p role="alert" className="mt-1 text-sm text-red-700">Varyantlar okunamadı; yalnızca ölçüler gösteriliyor.</p>}
      {dusuk.length ? (
        <ul className="mt-2 divide-y divide-stone-200 rounded-md border border-amber-300 bg-white text-sm">
          {dusuk.map((d) => <li key={d.ad} className="flex flex-wrap justify-between gap-x-4 px-4 py-2"><span className="font-medium">{d.ad}</span><span>Fiyat {para(d.fiyat)} · kâr {para(d.kar)} TL (%{d.oran.toLocaleString("tr-TR", { maximumFractionDigits: 1 })})</span></li>)}
        </ul>
      ) : <p className="mt-1 text-sm text-green-700">Yok.</p>}
    </section>
  );
}
