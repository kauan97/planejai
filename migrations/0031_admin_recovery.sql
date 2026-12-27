-- Recovery link of the admin (26/12/2026, src/admin/recovery.ts): with Face ID on, production has no password login, so
-- `npm run admin:recuperar` (tech lead's computer, through his wrangler login) writes here the SHA-256 of a one-time token
-- that lives 15 minutes. Only the hash is stored; the token travels in the link's #fragment, never in a URL the server logs.
CREATE TABLE admin_recovery (
  token_hash TEXT PRIMARY KEY,
  expires_at INTEGER NOT NULL
);
