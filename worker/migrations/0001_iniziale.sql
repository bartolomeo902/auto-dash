-- Il server non conosce nomi, password o contenuti: vede solo impronte, scatole cifrate, dimensioni e orari.
CREATE TABLE accounts (id TEXT PRIMARY KEY, name TEXT NOT NULL UNIQUE, a_pw TEXT NOT NULL, a_rec TEXT NOT NULL, rec TEXT NOT NULL, seq INTEGER NOT NULL DEFAULT 0, created INTEGER NOT NULL);
CREATE TABLE sessions (h TEXT PRIMARY KEY, acct TEXT NOT NULL, exp INTEGER NOT NULL);
CREATE INDEX sessions_acct ON sessions(acct);
CREATE TABLE items (acct TEXT NOT NULL, k TEXT NOT NULL, seq INTEGER NOT NULL, del INTEGER NOT NULL DEFAULT 0, box TEXT NOT NULL, PRIMARY KEY (acct, k));
CREATE INDEX items_seq ON items(acct, seq);
CREATE TABLE fails (k TEXT PRIMARY KEY, n INTEGER NOT NULL, t INTEGER NOT NULL);
