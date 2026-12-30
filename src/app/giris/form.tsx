"use client";

import { useActionState } from "react";
import { girisYap } from "./islemler";

const alan = "mt-1 w-full rounded-md border border-stone-300 bg-white px-3 py-2 text-base";

export function GirisFormu() {
  const [durum, gonder, bekliyor] = useActionState(girisYap, null);

  return (
    <form action={gonder} className="space-y-4">
      <label className="block text-sm font-medium">
        E-posta
        <input name="eposta" type="email" autoComplete="username" required defaultValue={durum?.eposta} className={alan} />
      </label>
      <label className="block text-sm font-medium">
        Şifre
        <input name="sifre" type="password" autoComplete="current-password" required className={alan} />
      </label>
      {durum && <p role="alert" className="text-sm text-red-700">{durum.hata}</p>}
      <button
        disabled={bekliyor}
        className="w-full rounded-md bg-stone-900 px-3 py-2 font-medium text-white hover:bg-stone-700 disabled:opacity-60"
      >
        {bekliyor ? "Giriş yapılıyor…" : "Giriş yap"}
      </button>
    </form>
  );
}
