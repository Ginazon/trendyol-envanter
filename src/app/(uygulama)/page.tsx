import Link from "next/link";
import { oturumZorunlu } from "@/lib/oturum";
import { KarUyarilari } from "./kar-uyarilari";
import { zaman } from "@/lib/sayi";

export default async function Ozet() {
  const { supabase } = await oturumZorunlu();
  const say = (...durum: string[]) =>
    supabase.from("varyantlar").select("id, tasarimlar!inner(durum)", { count: "exact", head: true }).in("tasarimlar.durum", durum);
  const [yayinda, beklemede, olculer, gorev, gecmis] = await Promise.all([
    say("yayinda", "yeniden_listelenecek"),
    say("beklemede"),
    supabase.from("olculer").select("id", { count: "exact", head: true }),
    supabase.from("uyandirma").select("son_calisma").maybeSingle(),
    supabase.from("dosya_gecmisi").select("id, dosya_adi, satir_sayisi, zaman").order("zaman", { ascending: false }).limit(5),
  ]);
  const hata = [yayinda, beklemede, olculer, gorev, gecmis].some((s) => s.error);

  return (
    <>
      <h1 className="text-xl font-semibold">Özet</h1>
      {hata && <p role="alert" className="mt-4 text-sm text-red-700">Veriler okunamadı; veritabanı kurulumu eksik olabilir.</p>}
      {!hata && olculer.count === 0 && (
        <p className="mt-4 rounded-md bg-amber-50 p-3 text-sm">
          Ölçüler henüz yok. Önce <Link href="/yedek" className="underline">Yedek</Link> sayfasından başlangıç verisini yükleyin.
        </p>
      )}
      <dl className="mt-6 grid gap-4 sm:grid-cols-3">
        {[
          ["Yayında varyant", yayinda.count],
          ["Beklemede varyant", beklemede.count],
          ["Ölçü", olculer.count],
        ].map(([ad, n]) => (
          <div key={ad} className="rounded-md border border-stone-200 bg-white p-4">
            <dt className="text-sm text-stone-600">{ad}</dt>
            <dd className="mt-1 text-2xl font-semibold">{n ?? "—"}</dd>
          </div>
        ))}
      </dl>
      <KarUyarilari supabase={supabase} />
      <h2 className="mt-8 font-medium">Son dosyalar</h2>
      <ul className="mt-2 space-y-1 text-sm text-stone-600">
        {gecmis.data?.map((d) => <li key={d.id}>{zaman(d.zaman)} · {d.dosya_adi} · {d.satir_sayisi} satır</li>)}
        {gecmis.data?.length === 0 && <li>Henüz dosya yok.</li>}
      </ul>
      <p className="mt-8 text-sm text-stone-600">
        Günlük görevin son çalışması: {gorev.data ? zaman(gorev.data.son_calisma) : "henüz çalışmadı"}
      </p>
    </>
  );
}
