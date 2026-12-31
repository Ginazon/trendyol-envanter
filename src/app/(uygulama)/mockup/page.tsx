import { oturumZorunlu } from "@/lib/oturum";
import { Studyo } from "./studyo";

export default async function Mockup() {
  const { supabase } = await oturumZorunlu();
  const [seriler, tasarimlar, kanepe] = await Promise.all([
    supabase.from("seriler").select("ad, olculer(yukseklik, en)").order("sira").order("yukseklik", { referencedTable: "olculer" }),
    supabase.from("tasarimlar").select("model_kodu").neq("durum", "beklemede").order("model_kodu"),
    supabase.from("sahneler").select("id").eq("oda", "olcu").limit(1),
  ]);
  return (
    <>
      <h1 className="text-xl font-semibold">Mockup</h1>
      <p className="mt-1 max-w-3xl text-sm text-stone-600">
        Bir veya birden çok tablo resmi seçin; en uygun ölçü serisi ve yön resimden bulunur. Düğmeye basınca her tasarım için 8 görsel sırayla hazırlanır. Oda ve detay görsellerini Gemini çizer: desenin, yazıların ve renklerin doğru çıktığını kontrol edin, hatalı olanı yeniden üretin.
      </p>
      {seriler.error || tasarimlar.error || kanepe.error ? (
        <p role="alert" className="mt-4 text-sm text-red-700">Veriler okunamadı; 0003_sahneler.sql çalıştırılmamış olabilir.</p>
      ) : !seriler.data.length ? (
        <p className="mt-4 text-sm">Önce Yedek sayfasından ölçüleri yükleyin.</p>
      ) : (
        <Studyo seriler={seriler.data} modeller={tasarimlar.data.map((t) => t.model_kodu)} kanepeVar={kanepe.data.length > 0} hazir={Boolean(process.env.GEMINI_API_KEY)} />
      )}
    </>
  );
}
