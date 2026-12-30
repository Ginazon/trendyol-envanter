import "server-only";
import { createServerClient } from "@supabase/ssr";
import { cookies } from "next/headers";
import { supabaseAyari } from "./ayar";

export async function sunucuIstemcisi() {
  // Ayar kontrolünden önce okunur ki sayfalar derlemede değil, istek anında çizilsin.
  const cerezler = await cookies();
  const ayar = supabaseAyari();
  if (!ayar) throw new Error("SUPABASE_URL ve SUPABASE_PUBLISHABLE_KEY tanımlı değil.");

  return createServerClient(ayar.url, ayar.anahtar, {
    cookies: {
      getAll: () => cerezler.getAll(),
      setAll(yeniler) {
        try {
          yeniler.forEach(({ name, value, options }) => cerezler.set(name, value, options));
        } catch {
          // Sayfa çizilirken çerez yazılamaz; oturumu proxy.ts yeniler.
        }
      },
    },
  });
}
