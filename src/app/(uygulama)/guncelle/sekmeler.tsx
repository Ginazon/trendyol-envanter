import Link from "next/link";

const sekmeler = [["/guncelle", "Stok ve fiyat"], ["/guncelle/bilgi", "Başlık, açıklama, görsel, desi"]];

export function Sekmeler({ secili }: { secili: string }) {
  return (
    <nav className="mt-3 flex flex-wrap gap-4 text-sm">
      {sekmeler.map(([yol, ad]) => <Link key={yol} href={yol} className={yol === secili ? "font-medium underline" : "text-stone-600"}>{ad}</Link>)}
    </nav>
  );
}
