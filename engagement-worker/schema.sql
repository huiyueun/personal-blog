PRAGMA foreign_keys = ON;
CREATE TABLE IF NOT EXISTS articles (id TEXT PRIMARY KEY, enabled INTEGER NOT NULL DEFAULT 1 CHECK(enabled IN (0,1)));
CREATE TABLE IF NOT EXISTS hearts (article TEXT NOT NULL REFERENCES articles(id), visitor TEXT NOT NULL, created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP, PRIMARY KEY(article,visitor));
CREATE TABLE IF NOT EXISTS comments (id TEXT PRIMARY KEY, article TEXT NOT NULL REFERENCES articles(id), name TEXT NOT NULL, body TEXT NOT NULL, state TEXT NOT NULL DEFAULT 'pending' CHECK(state IN ('pending','approved','rejected')), created_at TEXT NOT NULL DEFAULT CURRENT_TIMESTAMP);
CREATE INDEX IF NOT EXISTS comments_article_state ON comments(article,state,created_at);
CREATE TABLE IF NOT EXISTS limits (bucket TEXT PRIMARY KEY, n INTEGER NOT NULL, expires INTEGER NOT NULL);
CREATE INDEX IF NOT EXISTS limits_expires ON limits(expires);
