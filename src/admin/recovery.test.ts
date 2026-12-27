import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { consumeRecovery, hashRecoveryToken, newRecoveryToken, passwordLoginOn, recoveryInsertSql } from "./recovery";
import { bumpSessionGen, sessionKeyFor } from "./session-gen";
import { testD1 } from "./test-d1";

const NOW = Date.UTC(2026, 11, 26, 22);

describe("recovery link", () => {
  it("works once, while it lives, and the D1 never holds the token", async () => {
    const db = testD1();
    const token = newRecoveryToken();
    expect(token).toMatch(/^[A-Za-z0-9_-]{43}$/);
    db.sql.exec(recoveryInsertSql(await hashRecoveryToken(token), NOW + 15 * 60_000));
    expect(JSON.stringify(db.sql.prepare("SELECT * FROM admin_recovery").all())).not.toContain(token);
    expect(await consumeRecovery(db, newRecoveryToken(), NOW)).toBe(false);
    expect(await consumeRecovery(db, token, NOW)).toBe(true);
    expect(await consumeRecovery(db, token, NOW)).toBe(false);
  });

  it("refuses an expired or malformed token", async () => {
    const db = testD1();
    const token = newRecoveryToken();
    db.sql.exec(recoveryInsertSql(await hashRecoveryToken(token), NOW + 60_000));
    expect(await consumeRecovery(db, token, NOW + 60_000)).toBe(false);
    expect(await consumeRecovery(db, "' OR 1=1 --", NOW)).toBe(false);
    expect(() => recoveryInsertSql("x'); DROP TABLE admin_passkeys; --", NOW)).toThrow();
  });

  it("the session generation works on the real table", async () => {
    const db = testD1();
    const key = "k".repeat(48);
    expect(await sessionKeyFor(key, db)).toBe(key);
    await bumpSessionGen(db);
    await bumpSessionGen(db);
    expect(await sessionKeyFor(key, db)).toBe(`${key}#2`);
  });
});

describe("password login", () => {
  it("is off in production once a Face ID exists, and on in next dev", () => {
    expect(passwordLoginOn({ dev: false, hash: "h", passkeys: 1 })).toBe(false);
    expect(passwordLoginOn({ dev: false, hash: "h", passkeys: 0 })).toBe(true);
    expect(passwordLoginOn({ dev: false, passkeys: 0 })).toBe(false);
    expect(passwordLoginOn({ dev: false, plain: "p".repeat(12), passkeys: 0 })).toBe(false);
    expect(passwordLoginOn({ dev: true, plain: "p".repeat(12), passkeys: 3 })).toBe(true);
  });

  it("the route checks it before reading the password, and the page hides the form", () => {
    const route = readFileSync("src/app/admin/acoes/entrar/route.ts", "utf8");
    expect(route.indexOf("passwordLoginEnabled(env)")).toBeGreaterThan(0);
    expect(route.indexOf("passwordLoginEnabled(env)")).toBeLessThan(route.indexOf("checkLogin("));
    expect(readFileSync("src/app/admin/entrar/page.tsx", "utf8")).toMatch(/password \? \(/);
  });
});
