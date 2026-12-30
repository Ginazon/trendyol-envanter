"use server";

import { redirect } from "next/navigation";
import { sunucuIstemcisi } from "@/lib/supabase/sunucu";

export type GirisDurumu = { hata: string; eposta: string } | null;

export async function girisYap(_onceki: GirisDurumu, form: FormData): Promise<GirisDurumu> {
  const eposta = String(form.get("eposta") ?? "").trim();
  const sifre = String(form.get("sifre") ?? "");
  if (!eposta || !sifre) return { hata: "E-posta ve şifreyi yazın.", eposta };

  const supabase = await sunucuIstemcisi();
  const { error } = await supabase.auth.signInWithPassword({ email: eposta, password: sifre });
  if (error) {
    const hata =
      error.code === "invalid_credentials"
        ? "E-posta veya şifre hatalı."
        : error.status === 429
          ? "Çok fazla deneme yapıldı. Birkaç dakika sonra tekrar deneyin."
          : "Giriş yapılamadı. Biraz sonra tekrar deneyin.";
    return { hata, eposta };
  }
  redirect("/");
}

export async function cikisYap() {
  const supabase = await sunucuIstemcisi();
  // Yalnızca bu bilgisayardaki oturumu kapatır.
  await supabase.auth.signOut({ scope: "local" });
  redirect("/giris");
}
