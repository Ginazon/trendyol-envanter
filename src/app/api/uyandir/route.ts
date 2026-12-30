import { createClient } from "@supabase/supabase-js";
import { supabaseAyari } from "@/lib/supabase/ayar";

export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  const sifre = process.env.CRON_SECRET;
  if (!sifre || request.headers.get("authorization") !== `Bearer ${sifre}`) {
    return Response.json({ hata: "Yetkisiz" }, { status: 401 });
  }

  const ayar = supabaseAyari();
  if (!ayar) return Response.json({ hata: "Supabase ayarları eksik" }, { status: 500 });

  const supabase = createClient(ayar.url, ayar.anahtar, { auth: { persistSession: false } });
  const { error } = await supabase.rpc("uyandir");
  if (error) {
    console.error("Uyandırma başarısız:", error.message);
    return Response.json({ hata: "Uyandırma başarısız" }, { status: 500 });
  }
  return Response.json({ tamam: true });
}
