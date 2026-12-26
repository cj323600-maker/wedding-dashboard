CREATE TABLE IF NOT EXISTS rsvp (id TEXT PRIMARY KEY, at INTEGER NOT NULL, side TEXT NOT NULL, name TEXT NOT NULL, go TEXT NOT NULL, meal TEXT NOT NULL, adult INTEGER NOT NULL, child INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS people (ord INTEGER PRIMARY KEY, side TEXT NOT NULL, role TEXT NOT NULL, name TEXT NOT NULL, bank TEXT NOT NULL DEFAULT '', account TEXT NOT NULL DEFAULT '', phone TEXT NOT NULL DEFAULT '');
CREATE TABLE IF NOT EXISTS hits (k TEXT PRIMARY KEY, n INTEGER NOT NULL, until INTEGER NOT NULL);
CREATE TABLE IF NOT EXISTS meta (k TEXT PRIMARY KEY, v INTEGER NOT NULL);
INSERT OR IGNORE INTO meta VALUES ('ver', 1);
INSERT OR IGNORE INTO people (ord, side, role, name) VALUES
  (1,'신랑측','신랑','이재준'),(2,'신랑측','신랑 아버지','이창국'),(3,'신랑측','신랑 어머니','박남이'),
  (4,'신부측','신부','이유림'),(5,'신부측','신부 아버지','이정석'),(6,'신부측','신부 어머니','김세라');
