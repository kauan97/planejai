import { describe, expect, it } from "vitest";
import { testD1 } from "@/admin/test-d1";
import { DUMP_KEEP_HOURS, dumpRows, dumpSql } from "./comments";
import { GraphClient, type FetchLike } from "./graph";

const NOW = new Date("2026-12-20T20:00:00.000Z");
const ME = { id: "17841438914195150", username: "roteiro_sc" };
const at = (h: number) => new Date(NOW.getTime() - h * 3_600_000).toISOString();

describe("dumpRows", () => {
  it("keeps others' comments with text, oldest first, and never the user name", () => {
    const rows = dumpRows(
      [
        { id: "2", text: "Moto paga?", timestamp: at(1), from: { id: "a", username: "fulana" } },
        { id: "1", text: "Quanto custa?", timestamp: at(3), from: { id: "b", username: "ciclano" } },
        { id: "3", text: "Obrigado!", timestamp: at(2), from: { id: ME.id, username: ME.username } },
        { id: "4", text: "Valeu", timestamp: at(2), from: { username: "ROTEIRO_SC" } },
        { id: "5", text: "   ", timestamp: at(2) },
        { id: "6", text: "sem data" },
      ],
      ME,
    );
    expect(rows).toEqual([
      { commentId: "1", text: "Quanto custa?", commentedAt: at(3) },
      { commentId: "2", text: "Moto paga?", commentedAt: at(1) },
    ]);
    expect(JSON.stringify(rows)).not.toMatch(/fulana|ciclano/);
  });

  it("clips a text past the D1 limit", () => {
    const [row] = dumpRows([{ id: "1", text: "x".repeat(3000), timestamp: at(1) }], ME);
    expect(row!.text).toHaveLength(2200);
  });
});

describe("dumpSql", () => {
  it("replaces the dump of the post, keeps other posts, purges expired rows, survives a hostile text", () => {
    const db = testD1();
    const later = new Date(NOW.getTime() + (DUMP_KEEP_HOURS + 1) * 3_600_000);
    db.sql.exec(dumpSql("old", [{ commentId: "o1", text: "antigo", commentedAt: at(50) }], NOW));
    db.sql.exec(dumpSql("900", [{ commentId: "a", text: "vai sumir", commentedAt: at(5) }], later));
    expect(db.sql.prepare("SELECT media_id FROM ig_comment_dump").all()).toEqual([{ media_id: "900" }]);

    const evil = "x'); DROP TABLE ig_inbox; --";
    db.sql.exec(dumpSql("900", [{ commentId: "b", text: evil, commentedAt: at(1) }], later));
    expect(db.sql.prepare("SELECT comment_id, text FROM ig_comment_dump").all()).toEqual([{ comment_id: "b", text: evil }]);
    expect(db.sql.prepare("SELECT COUNT(*) AS n FROM ig_inbox").get()).toEqual({ n: 0 });
  });
});

describe("GraphClient.allMediaComments", () => {
  it("follows the pages until there is no next one", async () => {
    const seen: (string | null)[] = [];
    const fetchImpl: FetchLike = async (url) => {
      const after = new URL(url).searchParams.get("after");
      seen.push(after);
      const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
      if (!after) return ok({ data: [{ id: "1", text: "a", timestamp: at(2) }], paging: { cursors: { after: "p2" }, next: "https://next" } });
      return ok({ data: [{ id: "2", text: "b", timestamp: at(1) }], paging: { cursors: { after: "p3" } } });
    };
    const client = new GraphClient({ token: "t", igUserId: ME.id, fetch: fetchImpl });
    expect((await client.allMediaComments("900")).map((c) => c.id)).toEqual(["1", "2"]);
    expect(seen).toEqual([null, "p2"]);
  });
});
