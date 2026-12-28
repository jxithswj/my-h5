/**
 * 评论接口（Cloudflare Pages Functions + D1）
 * 路由：/api/comments
 *   GET    ?itemId=xxx   读取该内容下的全部评论
 *   POST   { itemId, text, replyTo, parentId, author }   发表评论或回复
 *   DELETE ?id=xxx       删除指定评论
 * 需在 Cloudflare Pages 项目 Settings → Bindings 中绑定 D1 数据库，变量名 COMMENTS_DB。
 */

const json = (data, status = 200) => new Response(JSON.stringify(data), {
  status,
  headers: {
    "Content-Type": "application/json; charset=utf-8",
    "Cache-Control": "no-store"
  }
});

const toClient = (row) => ({
  id: row.id,
  author: row.author || "访客",
  text: row.text,
  time: row.created_at,
  replyTo: row.reply_to || ""
});

function getDb(env) {
  return env && env.COMMENTS_DB;
}

// Pages Functions 文件路由：必须导出 onRequest / onRequestGet / onRequestPost 等处理器
export async function onRequestGet({ request, env }) {
  const db = getDb(env);
  if (!db) return json({ error: "数据库未绑定（COMMENTS_DB）" }, 503);

  const url = new URL(request.url);
  try {
    const itemId = (url.searchParams.get("itemId") || "").slice(0, 64);
    if (!itemId) return json({ error: "缺少 itemId" }, 400);
    const { results } = await db.prepare(
      "SELECT * FROM comments WHERE item_id = ? ORDER BY created_at DESC"
    ).bind(itemId).all();
    return json({ comments: (results || []).map(toClient) });
  } catch (err) {
    return json({ error: String(err && err.message || err) }, 500);
  }
}

export async function onRequestPost({ request, env }) {
  const db = getDb(env);
  if (!db) return json({ error: "数据库未绑定（COMMENTS_DB）" }, 503);

  try {
    const body = await request.json();
    const itemId = String(body.itemId || "").trim().slice(0, 64);
    const text = String(body.text || "").trim().slice(0, 500);
    const author = String(body.author || "访客").trim().slice(0, 30) || "访客";
    const replyTo = String(body.replyTo || "").trim().slice(0, 30);
    const parentId = String(body.parentId || "").trim().slice(0, 64);
    if (!itemId || !text) return json({ error: "缺少 itemId 或评论内容" }, 400);

    const id = "c" + Date.now().toString(36) + Math.random().toString(36).slice(2, 7);
    const createdAt = new Date().toLocaleString("zh-CN", { timeZone: "Asia/Shanghai" });
    await db.prepare(
      "INSERT INTO comments (id, item_id, parent_id, reply_to, author, text, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)"
    ).bind(id, itemId, parentId, replyTo, author, text, createdAt).run();
    return json({ comment: { id, author, text, time: createdAt, replyTo } }, 201);
  } catch (err) {
    return json({ error: String(err && err.message || err) }, 500);
  }
}

export async function onRequestDelete({ request, env }) {
  const db = getDb(env);
  if (!db) return json({ error: "数据库未绑定（COMMENTS_DB）" }, 503);

  const url = new URL(request.url);
  try {
    const id = (url.searchParams.get("id") || "").slice(0, 64);
    if (!id) return json({ error: "缺少 id" }, 400);
    await db.prepare("DELETE FROM comments WHERE id = ?").bind(id).run();
    return json({ ok: true });
  } catch (err) {
    return json({ error: String(err && err.message || err) }, 500);
  }
}
