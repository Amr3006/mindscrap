CREATE TABLE IF NOT EXISTS topics(id TEXT PRIMARY KEY,name TEXT,parent_id TEXT,description TEXT,created INTEGER);
CREATE TABLE IF NOT EXISTS item_topics(item_id TEXT,topic_id TEXT,PRIMARY KEY(item_id,topic_id));
CREATE INDEX IF NOT EXISTS i_it_topic ON item_topics(topic_id);
INSERT INTO topics(id,name,parent_id,created) SELECT lower(hex(randomblob(6))),topic,NULL,strftime('%s','now')*1000 FROM (SELECT DISTINCT topic FROM items WHERE topic IS NOT NULL AND topic!='');
INSERT OR IGNORE INTO item_topics SELECT i.id,t.id FROM items i JOIN topics t ON t.name=i.topic;
INSERT OR REPLACE INTO settings VALUES('tidy_due','1');
