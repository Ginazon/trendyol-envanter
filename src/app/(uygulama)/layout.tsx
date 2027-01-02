import Link from "next/link";
import { oturumZorunlu } from "@/lib/oturum";
import { cikisYap } from "../giris/islemler";

const sayfalar = [
  ["/", "Özet"],
  ["/urunler", "Ürünler"],
  ["/yeni", "Yeni ürün"],
  ["/guncelle", "Trendyol güncelle"],
  ["/etiket", "Etiket"],
  ["/olculer", "Fiyat ve kâr"],
  ["/kampanya", "Kampanya"],
  ["/karlilik", "Kârlılık"],
  ["/mockup", "Mockup"],
  ["/video", "Instagram"],
  ["/linkler", "Görsel linkleri"],
  ["/ice-aktar", "İçe aktar"],
  ["/ayarlar", "Ayarlar"],
  ["/yedek", "Yedek"],
] as const;

export default async function UygulamaDuzeni({ children }: { children: React.ReactNode }) {
  const { eposta } = await oturumZorunlu();
  return (
    <>
      <header className="border-b border-stone-200 bg-white">
        <div className="mx-auto flex max-w-5xl flex-wrap items-center gap-x-5 gap-y-2 px-6 py-3 text-sm">
          <span className="font-semibold">Woodretro Envanter</span>
          <nav className="flex flex-wrap gap-x-4 gap-y-1">
            {sayfalar.map(([yol, ad]) => (
              <Link key={yol} href={yol} className="text-stone-600 hover:text-stone-900">{ad}</Link>
            ))}
          </nav>
          <form action={cikisYap} className="ml-auto flex items-center gap-3 text-stone-500">
            <span className="hidden sm:inline">{eposta}</span>
            <button className="rounded-md border border-stone-300 px-2 py-1 hover:bg-stone-100">Çıkış</button>
          </form>
        </div>
      </header>
      <main className="mx-auto max-w-5xl px-6 py-8">{children}</main>
    </>
  );
}
