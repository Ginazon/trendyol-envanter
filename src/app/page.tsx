import { oturumZorunlu } from "@/lib/oturum";
import { cikisYap } from "./giris/islemler";

export default async function AnaSayfa() {
  const { supabase, eposta } = await oturumZorunlu();
  const { data, error } = await supabase.from("uyandirma").select("son_calisma").maybeSingle();

  const sonCalisma = error
    ? "okunamadı (veritabanı kurulumu eksik olabilir)"
    : data
      ? new Date(data.son_calisma).toLocaleString("tr-TR", { timeZone: "Europe/Istanbul" })
      : "henüz çalışmadı";

  return (
    <main className="mx-auto max-w-3xl px-6 py-10">
      <header className="flex flex-wrap items-center justify-between gap-4">
        <h1 className="text-2xl font-semibold">Woodretro Envanter</h1>
        <form action={cikisYap} className="flex items-center gap-3 text-sm text-stone-600">
          {eposta}
          <button className="rounded-md border border-stone-300 px-3 py-1.5 hover:bg-stone-100">Çıkış</button>
        </form>
      </header>
      <p className="mt-10 text-sm text-stone-600">Günlük görevin son çalışması: {sonCalisma}</p>
    </main>
  );
}
