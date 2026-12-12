ALTER TABLE items ADD COLUMN platform TEXT;
ALTER TABLE items ADD COLUMN archived INTEGER DEFAULT 0;
UPDATE items SET platform=CASE
 WHEN url IS NULL OR url='' THEN NULL
 WHEN url LIKE '%youtube.com%' OR url LIKE '%youtu.be%' THEN 'youtube'
 WHEN url LIKE '%facebook.com%' OR url LIKE '%fb.com%' OR url LIKE '%fb.watch%' THEN 'facebook'
 WHEN url LIKE '%instagram.com%' THEN 'instagram'
 WHEN url LIKE '%tiktok.com%' THEN 'tiktok'
 WHEN url LIKE '%reddit.com%' OR url LIKE '%redd.it%' THEN 'reddit'
 WHEN url LIKE '%//x.com%' OR url LIKE '%//www.x.com%' OR url LIKE '%twitter.com%' OR url LIKE '%//t.co/%' THEN 'x'
 WHEN url LIKE '%github.com%' THEN 'github'
 WHEN url LIKE '%pinterest.%' OR url LIKE '%//pin.it%' THEN 'pinterest'
 ELSE 'web' END;
UPDATE items SET category='short' WHERE url LIKE '%youtube.com/shorts/%';
UPDATE items SET category='document' WHERE kind='pdf';
