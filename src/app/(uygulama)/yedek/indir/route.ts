import { oturumZorunlu } from "@/lib/oturum";

export async function GET() {
  const { supabase } = await oturumZorunlu();
  const { data, error } = await supabase.rpc("yedek_al");
  if (error) {
    console.error("Yedek alma:", error.message);
    return new Response("Yedek alınamadı.", { status: 500 });
  }
  const tarih = new Date().toLocaleDateString("sv-SE", { timeZone: "Europe/Istanbul" });
  return new Response(JSON.stringify(data), {
    headers: {
      "content-type": "application/json; charset=utf-8",
      "content-disposition": `attachment; filename="woodretro-yedek-${tarih}.json"`,
      "cache-control": "no-store",
    },
  });
}
