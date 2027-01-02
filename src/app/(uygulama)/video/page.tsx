import { oturumZorunlu } from "@/lib/oturum";
import { ortamAl } from "@/lib/trendyol/sablon";
import { VideoStudyosu } from "./studyo";

export default async function Video() {
  const { supabase } = await oturumZorunlu();
  const [tasarimlar, ortam] = await Promise.all([
    supabase.from("tasarimlar").select("model_kodu, ad, gorseller").neq("durum", "beklemede").order("model_kodu"),
    ortamAl(supabase),
  ]);
  return (
    <>
      <h1 className="text-xl font-semibold">Instagram</h1>
      <p className="mt-1 max-w-3xl text-sm text-stone-600">
        Tablonun büyük resmini seçin; eser araştırılır ve iki farklı anlatım yazılır. Metni kontrol edip onaylayınca seslendirilir, video bu bilgisayarda hazırlanır. Aynı metinden kaydırmalı gönderi de çıkar. Resim, video ve görseller sisteme kaydedilmez, indirmeyi unutmayın.
      </p>
      {tasarimlar.error || !ortam ? (
        <p role="alert" className="mt-4 text-sm text-red-700">Veriler okunamadı, sayfayı yenileyin.</p>
      ) : !tasarimlar.data.length ? (
        <p className="mt-4 text-sm">Önce bir ürün ekleyin.</p>
      ) : (
        <VideoStudyosu urunler={tasarimlar.data.map((t) => ({ model: t.model_kodu, ad: t.ad, gorseller: (t.gorseller as string[]).filter(Boolean) }))} marka={ortam.sabit.marka || "Mağazamız"} hazir={Boolean(process.env.GEMINI_API_KEY)} />
      )}
    </>
  );
}
