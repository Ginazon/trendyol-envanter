import { supabaseAyari } from "@/lib/supabase/ayar";
import { GirisFormu } from "./form";

export const dynamic = "force-dynamic";

export default function GirisSayfasi() {
  return (
    <main className="mx-auto flex min-h-dvh max-w-sm flex-col justify-center px-6">
      <h1 className="mb-6 text-2xl font-semibold">Woodretro Envanter</h1>
      {supabaseAyari() ? (
        <GirisFormu />
      ) : (
        <p role="alert" className="text-sm text-red-700">
          Supabase ayarları eksik. .env.example dosyasındaki değerleri tanımlayıp uygulamayı yeniden başlatın.
        </p>
      )}
    </main>
  );
}
