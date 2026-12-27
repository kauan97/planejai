-- "Sair dos outros aparelhos" in /admin/acesso (26/12/2026, src/admin/session-gen.ts). The session cookie is a stateless
-- HMAC; its key is ADMIN_SESSION_KEY plus this generation, so bumping it ends every session signed before. One row, no
-- personal data. No row = generation 0 = the key alone, so the sessions open before this migration stay valid.
CREATE TABLE admin_meta (
  key TEXT PRIMARY KEY,
  value TEXT NOT NULL
);
