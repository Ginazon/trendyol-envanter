import { createServerClient } from "@supabase/ssr";
import { NextResponse, type NextRequest } from "next/server";
import { supabaseAyari } from "@/lib/supabase/ayar";

/** Giriş yapılmadan yalnızca giriş sayfası açılır; oturum çerezlerini de yeniler. */
export async function proxy(request: NextRequest) {
  const girisSayfasi = request.nextUrl.pathname === "/giris";
  const ayar = supabaseAyari();
  if (!ayar) return girisSayfasi ? NextResponse.next() : yonlendir(request, "/giris");

  let yanit = NextResponse.next({ request });
  const supabase = createServerClient(ayar.url, ayar.anahtar, {
    cookies: {
      getAll: () => request.cookies.getAll(),
      setAll(yeniler, basliklar) {
        yeniler.forEach(({ name, value }) => request.cookies.set(name, value));
        yanit = NextResponse.next({ request });
        yeniler.forEach(({ name, value, options }) => yanit.cookies.set(name, value, options));
        Object.entries(basliklar ?? {}).forEach(([ad, deger]) => yanit.headers.set(ad, deger));
      },
    },
  });

  const { data } = await supabase.auth.getClaims();
  if (!data && !girisSayfasi) return yonlendir(request, "/giris", yanit);
  if (data && girisSayfasi) return yonlendir(request, "/", yanit);
  return yanit;
}

function yonlendir(request: NextRequest, yol: string, onceki?: NextResponse) {
  const yanit = NextResponse.redirect(new URL(yol, request.url));
  onceki?.cookies.getAll().forEach((cerez) => yanit.cookies.set(cerez));
  return yanit;
}

export const config = {
  // api/uyandir kendi şifresiyle (CRON_SECRET) korunur.
  matcher: ["/((?!_next/static|_next/image|favicon\\.ico$|api/uyandir$).*)"],
};
