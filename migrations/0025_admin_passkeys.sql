-- Admin login with Face ID / Touch ID / the phone's lock (passkeys, WebAuthn; 24/12/2026, src/admin/passkey.ts).
-- One row per device the tech lead registered in /admin/acesso. Only the public key: the private one never leaves
-- the device. The password stays as the fallback.
CREATE TABLE IF NOT EXISTS admin_passkeys (
  -- Credential id (base64url), as the browser returns it.
  id TEXT PRIMARY KEY CHECK (length(id) <= 1400),
  -- P-256 public key, uncompressed (0x04 || x || y, 65 bytes), base64url.
  public_key TEXT NOT NULL CHECK (length(public_key) = 87),
  sign_count INTEGER NOT NULL DEFAULT 0,
  name TEXT NOT NULL CHECK (length(name) BETWEEN 1 AND 60),
  created_at TEXT NOT NULL,
  last_used_at TEXT
);

-- One-time challenges (5 minutes): taken out when used, so an answer is never accepted twice.
CREATE TABLE IF NOT EXISTS admin_challenges (
  challenge TEXT PRIMARY KEY,
  kind TEXT NOT NULL CHECK (kind IN ('cadastro', 'entrar')),
  expires_at INTEGER NOT NULL
);
