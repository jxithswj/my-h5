-- 在 Cloudflare Dashboard → D1 → 选择数据库 → Console 中执行以下建表语句
CREATE TABLE IF NOT EXISTS comments (
  id TEXT PRIMARY KEY,
  item_id TEXT NOT NULL,
  parent_id TEXT,
  reply_to TEXT,
  author TEXT NOT NULL DEFAULT '访客',
  text TEXT NOT NULL,
  created_at TEXT NOT NULL
);
CREATE INDEX IF NOT EXISTS idx_comments_item ON comments(item_id, created_at DESC);
