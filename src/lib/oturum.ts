import "server-only";
import { redirect } from "next/navigation";
import { sunucuIstemcisi } from "./supabase/sunucu";

/** Her korumalı sayfa ve sunucu işlemi bunu çağırır; proxy.ts tek başına yeterli sayılmaz. */
export async function oturumZorunlu() {
  const supabase = await sunucuIstemcisi();
  const { data } = await supabase.auth.getClaims();
  if (!data) redirect("/giris");
  return { supabase, eposta: data.claims.email ?? "" };
}
