import Link from "next/link";
import { oturumZorunlu } from "@/lib/oturum";
import { satisFiyati } from "@/lib/fiyat";
import { para } from "@/lib/sayi";
import { indirilmeleriAl } from "@/lib/trendyol/sablon";
import { OnayDugmesi, OnayiGeriAl } from "./onay";
import { LinkKutulari } from "../linkler/kutular";

const durumlar: Record<string, string> = {
  taslak: "Taslak",
  onay: "Onay bekliyor",
  yayinda: "Yayında",
  beklemede: "Beklemede",
};

export default async function Urunler({ searchParams }: PageProps<"/urunler">) {
  const { durum, model } = await searchParams;
  const secili = typeof durum === "string" && durum in durumlar ? durum : null;
  const { supabase } = await oturumZorunlu();
  let sorgu = supabase
    .from("tasarimlar")
    .select("id, olusturma, model_kodu, ad, durum, gorseller, seriler(ad), varyantlar(id, barkod, boyut, istisna_fiyat, trendyol_fiyat, trendyol_stok, trendyol_komisyon, olculer(fiyat))")
    .order("durum", { ascending: false }).order("model_kodu");
  if (secili) sorgu = sorgu.in("durum", secili === "yayinda" ? ["yayinda", "yeniden_listelenecek"] : [secili === "onay" ? "taslak" : secili]);
  if (typeof model === "string") sorgu = sorgu.eq("model_kodu", model);
  const [{ data: tasarimlar, error }, indirildi] = await Promise.all([sorgu, indirilmeleriAl(supabase)]);
  // Yükleme dosyası indirilen taslak Trendyol'un onayını bekler; İçe aktar veya elle işaretleme onu yayında yapar (K-73).
  const data = tasarimlar?.map((t) => ({ ...t, durum: t.durum === "taslak" && indirildi?.(t) ? "onay" : t.durum })).filter((t) => (secili !== "taslak" && secili !== "onay") || t.durum === secili);

  return (
    <>
      <h1 className="text-xl font-semibold">Ürünler</h1>
      <nav className="mt-3 flex flex-wrap gap-3 text-sm">
        {[[null, "Hepsi"] as const, ...Object.entries(durumlar)].map(([d, ad]) => (
          <Link key={ad} href={d ? `/urunler?durum=${d}` : "/urunler"} className={d === secili ? "font-medium underline" : "text-stone-600"}>{ad}</Link>
        ))}
      </nav>
      {error && <p role="alert" className="mt-4 text-sm text-red-700">Ürünler okunamadı.</p>}
      {data?.some((t) => t.durum === "onay") && <p className="mt-4 text-sm text-stone-600">Trendyol onaylayınca ürünü açıp &quot;Onaylandı&quot;ya basın; dosya yüklemeniz gerekmez.</p>}
      {data && <p className="mt-4 text-sm text-stone-600">{data.length} tasarım, {data.reduce((t, x) => t + x.varyantlar.length, 0)} varyant</p>}
      <div className="mt-2 divide-y divide-stone-200 rounded-md border border-stone-200 bg-white">
        {data?.map((t) => {
          const seri = t.seriler as unknown as { ad: string } | null;
          return (
            <details key={t.id} open={typeof model === "string"} className="px-4 py-3">
              <summary className="cursor-pointer text-sm">
                <span className="font-medium">{t.model_kodu}</span> · {t.ad}
                <span className="text-stone-500"> · {seri ? `${seri.ad} · ` : ""}{t.varyantlar.length} varyant · {t.gorseller.filter(Boolean).length} görsel linki · {durumlar[t.durum] ?? "Yayında"}</span>
              </summary>
              {t.durum === "onay" && <div className="mt-3"><OnayDugmesi modeller={[t.model_kodu]} /></div>}
              {/* İçe aktarma komisyonu doldurur; boşsa ürün elle işaretlenmiştir. */}
              {t.durum === "yayinda" && t.varyantlar.length > 0 && t.varyantlar.every((v) => v.trendyol_komisyon === null) && (
                <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-stone-600"><OnayiGeriAl model={t.model_kodu} />Elle onaylandı; fiyat ve stok sistemden yazıldı.</div>
              )}
              <div className="overflow-x-auto">
                <table className="mt-3 w-full text-left text-sm">
                  <thead className="text-stone-500"><tr><th className="font-normal">Barkod</th><th className="font-normal">Boyut</th><th className="font-normal">Sistem fiyatı</th><th className="font-normal">Trendyol fiyatı</th><th className="font-normal">Stok</th></tr></thead>
                  <tbody>
                    {t.varyantlar.toSorted((a, b) => (a.trendyol_fiyat ?? 0) - (b.trendyol_fiyat ?? 0)).map((v) => {
                      const olcu = v.olculer as unknown as { fiyat: number | null } | null;
                      return (
                        <tr key={v.id}>
                          <td className="py-1 pr-3">{v.barkod}</td>
                          <td className="pr-3">{v.boyut ?? "—"}</td>
                          <td className="pr-3">{para(satisFiyati({ istisna_fiyat: v.istisna_fiyat, olcu }))}{v.istisna_fiyat !== null && " (istisna)"}</td>
                          <td className="pr-3">{para(v.trendyol_fiyat)}</td>
                          <td>{v.trendyol_stok}</td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
              {t.durum !== "beklemede" && <div className="mt-4"><LinkKutulari id={t.id} gorseller={t.gorseller} /></div>}
            </details>
          );
        })}
      </div>
    </>
  );
}
