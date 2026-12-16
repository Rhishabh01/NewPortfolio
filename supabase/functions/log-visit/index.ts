import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": Deno.env.get("ALLOWED_ORIGIN") ?? "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};
const reply = (status = 200) => new Response("ok", { status, headers: cors });

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return reply();
  if (req.method !== "POST") return reply(405);
  try {
    const ip = req.headers.get("x-forwarded-for")?.split(",")[0]?.trim() ?? "";
    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!;
    // Store a salted hash only, never the address itself.
    const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(ip + key));
    const ipHash = [...new Uint8Array(digest)].map((x) => x.toString(16).padStart(2, "0")).join("");
    const db = createClient(Deno.env.get("SUPABASE_URL")!, key);

    // Count the same visitor once per 30 minutes.
    const since = new Date(Date.now() - 30 * 60 * 1000).toISOString();
    const { data: recent, error } = await db.from("page_visits").select("id")
      .eq("ip_hash", ipHash).gte("visited_at", since).limit(1);
    if (error) throw error;
    if (recent.length) return reply();

    let country: string | null = null;
    try {
      const res = await fetch(`https://api.country.is/${encodeURIComponent(ip)}`, { signal: AbortSignal.timeout(3000) });
      if (res.ok) country = (await res.json()).country ?? null;
    } catch (e) {
      console.warn("Country lookup failed", e);
    }
    const { error: insertError } = await db.from("page_visits").insert({ country, ip_hash: ipHash });
    if (insertError) throw insertError;
    return reply();
  } catch (error) {
    console.error(error);
    return reply(500);
  }
});