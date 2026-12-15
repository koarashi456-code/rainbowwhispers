// 彩之語 send-push：小鈴鐺有新通知時，推到會員／引路人的手機（Web Push）
// 放在 Supabase → Edge Functions，名字一定要叫 send-push，並且關掉「Verify JWT」（資料庫和網頁呼叫時不帶登入）
// 誰會呼叫：
//   - 資料庫觸發器 rw_push_notice（member_notices 有新的一筆）：{ op: "notice", id }
//   - 網頁第一次開手機通知、拿公開金鑰：{ op: "key" }
// 推播金鑰第一次用到時自己產生，存在 push_config（只有伺服器讀得到），不用另外設定任何密碼
import webpush from "npm:web-push@3.6.7";
import { createClient } from "npm:@supabase/supabase-js@2";

const SITE = "https://koarashi456-code.github.io/rainbowwhispers/";
const CONTACT = "https://koarashi456-code.github.io";
const CORS = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

function serviceKey(): string {
  const k = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY");
  if (k) return k;
  try {
    const o = JSON.parse(Deno.env.get("SUPABASE_SECRET_KEYS") ?? "{}");
    return o.default ?? (Object.values(o)[0] as string) ?? "";
  } catch {
    return "";
  }
}
const db = createClient(Deno.env.get("SUPABASE_URL")!, serviceKey(), { auth: { persistSession: false } });

function json(d: unknown, status = 200) {
  return new Response(JSON.stringify(d), { status, headers: { ...CORS, "Content-Type": "application/json" } });
}

// 推播金鑰：有就用，沒有就產生一組存起來（兩個同時產生時，以先存進去的為準）
async function vapid(): Promise<{ public_key: string; private_key: string }> {
  const { data, error } = await db.from("push_config").select("public_key, private_key").eq("id", 1).maybeSingle();
  if (error) throw new Error("push_config: " + error.message);
  if (data) return data;
  const k = webpush.generateVAPIDKeys();
  await db.from("push_config").upsert({ id: 1, public_key: k.publicKey, private_key: k.privateKey }, { onConflict: "id", ignoreDuplicates: true });
  const again = await db.from("push_config").select("public_key, private_key").eq("id", 1).single();
  if (again.error) throw new Error("push_config: " + again.error.message);
  return again.data;
}

// 送一則通知：先把 pushed_at 填上（同一則只會送一次），再送到這個人所有開過通知的裝置
async function notice(id: string) {
  const { data: n, error } = await db.from("member_notices")
    .update({ pushed_at: new Date().toISOString() })
    .eq("id", id).is("pushed_at", null)
    .select("id, member_uid, kind, title, body, link")
    .maybeSingle();
  if (error) throw new Error("member_notices: " + error.message);
  if (!n) return { sent: 0, skip: "已送過或找不到" };
  const { data: subs } = await db.from("push_subs").select("id, endpoint, p256dh, auth").eq("member_uid", n.member_uid);
  if (!subs || !subs.length) return { sent: 0, skip: "沒有開手機通知" };
  const k = await vapid();
  webpush.setVapidDetails(CONTACT, k.public_key, k.private_key);
  let url = SITE;
  try { url = new URL(n.link || "index.html", SITE).href; } catch { /* 用首頁 */ }
  const payload = JSON.stringify({ title: n.title || "彩之語", body: n.body || "", url });
  let sent = 0, gone = 0;
  await Promise.all(subs.map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 86400, urgency: "high" });
      sent++;
    } catch (e) {
      const code = (e as { statusCode?: number }).statusCode;
      // 404／410＝那台裝置已經取消通知（或換了瀏覽器），刪掉
      if (code === 404 || code === 410) { gone++; await db.from("push_subs").delete().eq("id", s.id); }
      else console.error("push 失敗", code, String((e as Error).message ?? e));
    }
  }));
  return { sent, gone };
}

Deno.serve(async (req) => {
  if (req.method === "OPTIONS") return new Response("ok", { headers: CORS });
  try {
    const b = await req.json().catch(() => ({}));
    if (b && b.op === "key") return json({ key: (await vapid()).public_key });
    if (b && b.op === "notice" && b.id != null) return json(await notice(String(b.id)));
    return json({ error: "op 要是 key 或 notice" }, 400);
  } catch (e) {
    console.error(e);
    return json({ error: String((e as Error).message ?? e) }, 500);
  }
});
