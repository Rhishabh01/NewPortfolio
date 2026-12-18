import { createClient } from "https://esm.sh/@supabase/supabase-js@2";

const cors = {
  "Access-Control-Allow-Origin": Deno.env.get("ALLOWED_ORIGIN") ?? "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
  "Content-Type": "application/json",
};

function reply(status: number, body: Record<string, string> = { ok: "true" }) {
  return new Response(JSON.stringify(body), { status, headers: cors });
}

function validIPv4(value: string) {
  const parts = value.split(".");
  return parts.length === 4 && parts.every((part) => {
    if (!/^\d{1,3}$/.test(part)) return false;
    const number = Number(part);
    return number >= 0 && number <= 255;
  });
}

function validIPv6(value: string) {
  if (!value || value.includes("%") || /[^0-9a-f:]/i.test(value)) return false;
  const halves = value.split("::");
  if (halves.length > 2) return false;
  const groups = (halves[0] ? halves[0].split(":") : [])
    .concat(halves.length === 2 && halves[1] ? halves[1].split(":") : []);
  const hasEmbeddedIPv4 = groups.some((group) => group.includes("."));
  if (hasEmbeddedIPv4) {
    const last = groups.at(-1) ?? "";
    if (!validIPv4(last)) return false;
    groups.splice(-1, 1, "ipv4", "ipv4");
  }
  if (groups.some((group) => !/^[0-9a-f]{1,4}$/i.test(group) && group !== "ipv4")) return false;
  return halves.length === 2 ? groups.length < 8 : groups.length === 8;
}

function validIP(value: string | null) {
  const ip = value?.trim() ?? "";
  return validIPv4(ip) || validIPv6(ip) ? ip : null;
}

function clientIP(req: Request) {
  // These headers are supplied by the hosting proxy. Never read an IP or
  // country from the request body, which is controlled by the visitor.
  const candidates: Array<[string, string | null]> = [
    ["cf-connecting-ip", req.headers.get("cf-connecting-ip")],
    ["x-real-ip", req.headers.get("x-real-ip")],
    ["x-forwarded-for", req.headers.get("x-forwarded-for")?.split(",", 1)[0]],
  ];
  for (const [source, candidate] of candidates) {
    const ip = validIP(candidate);
    if (ip) return { ip, source };
  }
  return { ip: null, source: "none" };
}

function countryCode(value: unknown) {
  const country = typeof value === "string" ? value.trim().toUpperCase() : "";
  return /^[A-Z]{2}$/.test(country) ? country : null;
}

Deno.serve(async (req) => {
  console.info("visit request received", { method: req.method });
  if (req.method === "OPTIONS") return reply(200);
  if (req.method !== "POST") return reply(405, { error: "method_not_allowed" });

  try {
    const { ip, source } = clientIP(req);
    console.info("client IP inspected", { header: source, valid: Boolean(ip) });

    const key = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
    const url = Deno.env.get("SUPABASE_URL");
    if (!key || !url) throw new Error("Supabase server configuration is incomplete");

    // A missing IP must not collapse every visitor into one shared hash.
    // Without an IP, use a unique per-request identifier and skip deduplication.
    const identifier = ip ?? `anonymous-request:${crypto.randomUUID()}`;
    const digest = await crypto.subtle.digest(
      "SHA-256",
      new TextEncoder().encode(`${identifier}:${key}`),
    );
    const ipHash = [...new Uint8Array(digest)]
      .map((byte) => byte.toString(16).padStart(2, "0"))
      .join("");
    const db = createClient(url, key);

    if (ip) {
      const since = new Date(Date.now() - 5 * 60 * 1000).toISOString();
      const { data: recent, error } = await db
        .from("page_visits")
        .select("id")
        .eq("ip_hash", ipHash)
        .gte("visited_at", since)
        .limit(1);
      if (error) throw new Error(`recent-visit lookup failed: ${error.message}`);
      if (recent?.length) {
        console.info("duplicate visit ignored");
        return reply(200, { ok: "true", duplicate: "true" });
      }
    }

    let country: string | null = null;
    if (ip) {
      try {
        const response = await fetch(`https://api.country.is/${encodeURIComponent(ip)}`, {
          signal: AbortSignal.timeout(3000),
        });
        if (!response.ok) throw new Error(`country API returned ${response.status}`);
        country = countryCode((await response.json()).country);
        console.info("country lookup completed", { found: Boolean(country) });
      } catch (error) {
        console.warn("country lookup failed; recording visit as Unknown", {
          reason: error instanceof Error ? error.message : "unknown error",
        });
      }
    } else {
      console.warn("no valid client IP; recording without country or deduplication");
    }

    const { error: insertError } = await db
      .from("page_visits")
      .insert({ country, ip_hash: ipHash });
    if (insertError) throw new Error(`visit insert failed: ${insertError.message}`);
    console.info("visit inserted", { country: country ?? "Unknown" });
    return reply(200);
  } catch (error) {
    console.error("visit recording failed", {
      reason: error instanceof Error ? error.message : "unknown error",
    });
    return reply(500, { error: "visit_recording_failed" });
  }
});
