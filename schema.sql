-- Mindscrap: COMPLETE, CURRENT D1 schema (safe to run more than once).
-- Fresh install:  npx wrangler d1 execute mindscrap --remote --file=schema.sql
-- Upgrading an older database? Apply only what it lacks from migrations/ (see migrations/README.md).
-- When the database changes: add migrations/migrateN.sql AND update this file in the same commit.

CREATE TABLE IF NOT EXISTS items(id TEXT PRIMARY KEY,kind TEXT,title TEXT,url TEXT,content TEXT,summary TEXT,tags TEXT DEFAULT '',category TEXT,image TEXT,file TEXT,fav INTEGER DEFAULT 0,col TEXT,created INTEGER, status TEXT DEFAULT 'pending', attempts INTEGER DEFAULT 0, platform TEXT, archived INTEGER DEFAULT 0, files TEXT, grp TEXT, grp_at INTEGER);
CREATE TABLE IF NOT EXISTS cache(h TEXT PRIMARY KEY,out TEXT);
CREATE TABLE IF NOT EXISTS logs(id INTEGER PRIMARY KEY AUTOINCREMENT,ts INTEGER,level TEXT,msg TEXT);
CREATE TABLE IF NOT EXISTS settings(k TEXT PRIMARY KEY,v TEXT);
CREATE TABLE IF NOT EXISTS topics(id TEXT PRIMARY KEY,name TEXT,parent_id TEXT,description TEXT,created INTEGER);
CREATE TABLE IF NOT EXISTS item_topics(item_id TEXT,topic_id TEXT,PRIMARY KEY(item_id,topic_id));
CREATE INDEX IF NOT EXISTS i_created ON items(created DESC);
CREATE INDEX IF NOT EXISTS i_it_topic ON item_topics(topic_id);
