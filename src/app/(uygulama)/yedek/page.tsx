import { oturumZorunlu } from "@/lib/oturum";
import { Form } from "../form";
import { geriYukle } from "./islemler";

export default async function Yedek() {
  await oturumZorunlu();
  return (
    <>
      <h1 className="text-xl font-semibold">Yedek</h1>
      <section className="mt-6 max-w-2xl rounded-md border border-stone-200 bg-white p-4 text-sm">
        <h2 className="text-base font-medium">Yedek indir</h2>
        <p className="mt-1 text-stone-600">Bütün veriler tek dosyada iner. Dosyada maliyetler ve adres bilgisi vardır, paylaşmayın.</p>
        <a href="/yedek/indir" download className="mt-4 inline-block rounded-md bg-stone-900 px-3 py-2 font-medium text-white hover:bg-stone-700">Yedeği indir</a>
      </section>
      <section className="mt-6 max-w-2xl rounded-md border border-stone-200 bg-white p-4 text-sm">
        <h2 className="text-base font-medium">Yedeği geri yükle</h2>
        <p className="mt-1 text-stone-600">Sistemdeki bütün verilerin yerine dosyadakiler gelir. Önce güncel bir yedek indirin.</p>
        <Form islem={geriYukle} dugmeler={[{ ad: "Geri yükle" }]}>
          <input type="file" name="dosya" accept=".json" required aria-label="Yedek dosyası" className="mt-4 block" />
          <label className="mt-3 flex items-center gap-2"><input type="checkbox" name="onay" required /> Mevcut verilerin silineceğini biliyorum</label>
        </Form>
      </section>
    </>
  );
}
