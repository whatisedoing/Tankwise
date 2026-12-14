import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";

// Tankwise advice. A signed-in user sends a short summary of a species or tank; Claude answers briefly.
// verify_jwt is off so this function can return friendly errors; it checks the user's token itself.

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

const MODEL = "claude-haiku-5-5";
const SYSTEM = `You are a practical freshwater aquarium advisor inside a personal tank-logging app.
You are given a JSON summary of the person's tank, what lives in it, recent water test readings, overdue chores, and sometimes a species guide entry and a question.
Rules:
- Use only the data given plus well-established aquarium knowledge. If something is not in the data, say you do not know it instead of guessing.
- Be concrete: compare their numbers to what the species needs, name the specific issue, and give the next step.
- Be honest about uncertainty. For sick animals, say a vet or experienced keeper is a better judge than you; do not diagnose with certainty.
- Water test readings come from colour strips and are approximate.
- Plain text only: short paragraphs, no headings, no markdown, under 180 words unless a question needs more.`;

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const jwt = (req.headers.get("authorization") ?? "").replace(/^Bearer /i, "");
    const { data: u } = await admin.auth.getUser(jwt);
    if (!u?.user) return json({ error: "unauthorized" }, 401);
    const key = Deno.env.get("ANTHROPIC_API_KEY");
    if (!key) return json({ error: "not_configured" }, 503);

    const body = await req.json().catch(() => ({}));
    const ctx = JSON.stringify(body.context ?? {}).slice(0, 8000);
    const q = String(body.question ?? "").trim().slice(0, 600);
    const what = body.kind === "species" ? "Should this species suit the tank, and what should they know before or while keeping it?" : body.kind === "tank" ? "Review the overall state of this tank and tell me what deserves attention first." : "How is this animal or plant likely doing in this tank, and is there anything to adjust?";
    const user = `Data:\n${ctx}\n\nRequest: ${q || what}`;

    const r = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: { "x-api-key": key, "anthropic-version": "2023-06-01", "content-type": "application/json" },
      body: JSON.stringify({ model: MODEL, max_tokens: 700, system: SYSTEM, messages: [{ role: "user", content: user }] }),
    });
    const out = await r.json().catch(() => ({}));
    if (!r.ok) return json({ error: "upstream", status: r.status, detail: out?.error?.message ?? null }, 502);
    const text = (out.content ?? []).filter((c: any) => c.type === "text").map((c: any) => c.text).join("\n").trim();
    return json({ text });
  } catch (e: any) {
    return json({ error: String(e?.message ?? e) }, 500);
  }
});
