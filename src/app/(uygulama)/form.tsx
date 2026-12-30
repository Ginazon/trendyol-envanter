"use client";

import { startTransition, useActionState } from "react";

export type Sonuc = { tamam: boolean; mesaj: string } | null;

/** Sonucu altında gösteren ortak form. Birden çok düğme "islem" adıyla ayrılır. */
export function Form({ islem, dugmeler, children }: {
  islem: (onceki: Sonuc, form: FormData) => Promise<Sonuc>;
  dugmeler: { ad: string; deger?: string; onay?: string }[];
  children: React.ReactNode;
}) {
  const [sonuc, gonder, bekliyor] = useActionState(islem, null);
  return (
    <form
      // onSubmit: React'in form sonrası alanları sıfırlamasını önler.
      onSubmit={(e) => {
        e.preventDefault();
        const veri = new FormData(e.currentTarget, (e.nativeEvent as SubmitEvent).submitter);
        startTransition(() => gonder(veri));
      }}
    >
      {children}
      <div className="mt-4 flex flex-wrap items-center gap-3">
        {dugmeler.map((d, i) => (
          <button
            key={d.ad}
            name="islem"
            value={d.deger ?? ""}
            disabled={bekliyor}
            formNoValidate={Boolean(d.onay)}
            onClick={(e) => d.onay && !confirm(d.onay) && e.preventDefault()}
            className={`rounded-md px-3 py-2 text-sm font-medium disabled:opacity-60 ${i === 0 ? "bg-stone-900 text-white hover:bg-stone-700" : "border border-stone-300 hover:bg-stone-100"}`}
          >
            {d.ad}
          </button>
        ))}
        {bekliyor && <span className="text-sm text-stone-500">Çalışıyor…</span>}
        {!bekliyor && sonuc && (
          <p role="status" className={`whitespace-pre-line text-sm ${sonuc.tamam ? "text-green-700" : "text-red-700"}`}>{sonuc.mesaj}</p>
        )}
      </div>
    </form>
  );
}
