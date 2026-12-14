import "jsr:@supabase/functions-js/edge-runtime.d.ts";
import { createClient } from "jsr:@supabase/supabase-js@2";
import webpush from "npm:web-push@3.6.7";

// Tankwise reminders. Two callers:
//  1. pg_cron, with the x-cron-secret header: sends every reminder that is due.
//  2. A signed-in user (their JWT), with { test: true }: sends a test notification to that user only.
// verify_jwt is off because this function checks one of those two credentials itself.

const admin = createClient(Deno.env.get("SUPABASE_URL")!, Deno.env.get("SUPABASE_SERVICE_ROLE_KEY")!, { auth: { persistSession: false } });
const cors = { "Access-Control-Allow-Origin": "*", "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type, x-cron-secret", "Access-Control-Allow-Methods": "POST, OPTIONS" };
const json = (b: unknown, s = 200) => new Response(JSON.stringify(b), { status: s, headers: { ...cors, "Content-Type": "application/json" } });

async function secrets() {
  const { data, error } = await admin.from("aq_private").select("key,value");
  if (error) throw error;
  return Object.fromEntries((data ?? []).map((r: any) => [r.key, r.value]));
}

type Payload = { title: string; body: string; url?: string; tag?: string };

async function deliver(userId: string, p: Payload, vapid: Record<string, string>) {
  const out = { pushed: 0, failed: 0, ha: null as null | string };
  webpush.setVapidDetails("https://wupafyrlpzxbvhpvpfvg.supabase.co", vapid.vapid_public, vapid.vapid_private);
  const { data: subs } = await admin.from("aq_push_subs").select("id,endpoint,p256dh,auth").eq("user_id", userId);
  for (const s of subs ?? []) {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, JSON.stringify(p), { TTL: 60 * 60 * 12 });
      out.pushed++;
    } catch (e: any) {
      out.failed++;
      if (e?.statusCode === 404 || e?.statusCode === 410) await admin.from("aq_push_subs").delete().eq("id", s.id);
    }
  }
  const { data: set } = await admin.from("aq_settings").select("ha_webhook_url").eq("user_id", userId).maybeSingle();
  const ha = set?.ha_webhook_url?.trim();
  if (ha) {
    try {
      const r = await fetch(ha, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ source: "tankwise", title: p.title, message: p.body, url: p.url ?? null, tag: p.tag ?? null }) });
      out.ha = r.ok ? "ok" : `http ${r.status}`;
    } catch (e: any) { out.ha = "error: " + (e?.message ?? e); }
  }
  return out;
}

Deno.serve(async (req: Request) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: cors });
  try {
    const vapid = await secrets();
    const cron = req.headers.get("x-cron-secret");

    if (cron) {
      if (cron !== vapid.cron_secret) return json({ error: "forbidden" }, 403);
      const now = new Date();
      const staleBefore = new Date(now.getTime() - 24 * 3600 * 1000).toISOString();
      // Drop anything more than a day late rather than sending an old reminder.
      await admin.from("aq_reminders").update({ sent_at: now.toISOString() }).is("sent_at", null).lt("fire_at", staleBefore);
      const { data: due } = await admin.from("aq_reminders").select("id").is("sent_at", null).lte("fire_at", now.toISOString()).order("fire_at").limit(200);
      const ids = (due ?? []).map((r: any) => r.id);
      if (!ids.length) return json({ due: 0 });
      // Claim the rows first so overlapping runs never send twice.
      const { data: claimed } = await admin.from("aq_reminders").update({ sent_at: now.toISOString() }).in("id", ids).is("sent_at", null).select("user_id,title,body,url,task_id");
      let sent = 0;
      for (const r of claimed ?? []) {
        const res = await deliver(r.user_id, { title: r.title, body: r.body, url: r.url ?? undefined, tag: r.task_id ?? undefined }, vapid);
        if (res.pushed || res.ha === "ok") sent++;
      }
      return json({ due: ids.length, claimed: claimed?.length ?? 0, sent });
    }

    const jwt = (req.headers.get("authorization") ?? "").replace(/^Bearer /i, "");
    const { data: u } = await admin.auth.getUser(jwt);
    if (!u?.user) return json({ error: "unauthorized" }, 401);
    const body = await req.json().catch(() => ({}));
    if (!body.test) return json({ error: "nothing to do" }, 400);
    const res = await deliver(u.user.id, { title: "Tankwise test", body: "Reminders are working on this device.", url: "#/home", tag: "aq-test" }, vapid);
    return json(res);
  } catch (e: any) {
    return json({ error: String(e?.message ?? e) }, 500);
  }
});
