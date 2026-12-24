import { describe, expect, it } from "vitest";
import { testD1 } from "@/admin/test-d1";
import { GraphClient, insightValues, type FetchLike } from "./graph";
import { brasiliaDay, collectInsights, firstLine, insightsSql, MAX_AGE_DAYS, REEL_METRICS } from "./insights";
import type { SocialPost } from "./schema";

const NOW = new Date("2026-12-24T09:40:00.000Z");
const ME = "17841438914195150";
const daysAgo = (d: number) => new Date(NOW.getTime() - d * 86_400_000).toISOString().replace("Z", "+0000");

const MEDIA = [
  { id: "101", caption: "\nFila da SC-401: o caminho pelo leste\n#floripa", permalink: "https://www.instagram.com/reel/AAA/", timestamp: daysAgo(1), media_product_type: "REELS" },
  { id: "102", caption: "Carrossel", permalink: "https://www.instagram.com/p/BBB/", timestamp: daysAgo(2), media_product_type: "FEED" },
  { id: "103", caption: "Reel antigo", permalink: "https://www.instagram.com/reel/CCC/", timestamp: daysAgo(MAX_AGE_DAYS + 1), media_product_type: "REELS" },
  { id: "104", caption: "Reel novo demais", permalink: "https://www.instagram.com/reel/DDD/", timestamp: daysAgo(0.1), media_product_type: "REELS" },
];

/** A fake Graph API: `refuse` makes one metric unknown (the whole set fails with 400, like Meta). */
function fakeApi(opts: { refuse?: string; noInsights?: boolean } = {}) {
  const calls: string[] = [];
  const fetchImpl: FetchLike = async (url) => {
    const u = new URL(url);
    const path = u.pathname.replace(/^\/v[\d.]+\//, "");
    calls.push(url);
    const ok = (body: unknown) => ({ ok: true, status: 200, json: async () => body });
    const fail = (status: number, message: string, code: number) => ({ ok: false, status, json: async () => ({ error: { message, code } }) });
    if (path === ME) return ok({ followers_count: 87, media_count: 30, id: ME });
    if (path === `${ME}/media`) return ok({ data: MEDIA });
    if (path === `${ME}/insights`) {
      if (opts.noInsights) return fail(403, "(#10) Application does not have permission for this action", 10);
      return ok({ data: [{ name: "profile_views", total_value: { value: 41 } }, { name: "profile_links_taps", total_value: { value: 6 } }] });
    }
    const m = path.match(/^(\d+)\/insights$/);
    if (m) {
      if (opts.noInsights) return fail(403, "(#10) Application does not have permission for this action", 10);
      const metrics = (u.searchParams.get("metric") ?? "").split(",");
      if (opts.refuse && metrics.includes(opts.refuse)) return fail(400, `(#100) metric[0] must be one of the following values`, 100);
      // 104 is too new: Meta answers an empty list, not zeros.
      if (m[1] === "104") return ok({ data: [] });
      const values: Record<string, number> = { views: 1520, reach: 1100, likes: 64, comments: 9, saved: 21, shares: 13, ig_reels_avg_watch_time: 8450, reels_skip_rate: 41.5 };
      return ok({ data: metrics.map((name) => ({ name, period: "lifetime", values: [{ value: values[name] }] })) });
    }
    throw new Error(`inesperado: ${url}`);
  };
  return { calls, client: new GraphClient({ token: "t", igUserId: ME, fetch: fetchImpl }) };
}

const POSTS = [{ id: "video-16-fila-sc401", mediaId: "101" }] as unknown as SocialPost[];

describe("reel insights (daily snapshot)", () => {
  it("reads the account and the reels of the last 60 days, links each to its post folder", async () => {
    const { client } = fakeApi();
    const run = await collectInsights(client, POSTS, NOW);
    expect(run).toMatchObject({ day: "2026-12-24", totalsDay: "2026-12-23", followers: 87, mediaCount: 30, profileViews: 41, linkTaps: 6, problems: [] });
    expect(run.reels.map((r) => r.mediaId)).toEqual(["101", "104"]); // no carousel, nothing older than 60 days
    expect(run.reels[0]).toMatchObject({ postId: "video-16-fila-sc401", caption: "Fila da SC-401: o caminho pelo leste", values: { views: 1520, saved: 21, ig_reels_avg_watch_time: 8450 } });
    expect(run.reels[1]).toMatchObject({ postId: null, values: {} });
  });

  it("asks yesterday's account totals for the whole Brasília day", async () => {
    const { calls, client } = fakeApi();
    await collectInsights(client, POSTS, NOW);
    const u = new URL(calls.find((c) => c.includes(`${ME}/insights`))!);
    expect(u.searchParams.get("since")).toBe(String(Date.parse("2026-12-23T03:00:00Z") / 1000));
    expect(u.searchParams.get("until")).toBe(String(Date.parse("2026-12-24T03:00:00Z") / 1000));
    expect(u.searchParams.get("metric_type")).toBe("total_value");
    // The token never goes in a URL.
    expect(calls.join(" ")).not.toMatch(/access_token|Bearer/);
  });

  it("a metric the API version refuses is skipped, one line in the problems, the rest still read", async () => {
    const { client } = fakeApi({ refuse: "reels_skip_rate" });
    const run = await collectInsights(client, POSTS, NOW);
    expect(run.reels[0]!.values).toMatchObject({ views: 1520, likes: 64 });
    expect(run.reels[0]!.values).not.toHaveProperty("reels_skip_rate");
    expect(run.problems.filter((p) => p.startsWith("métrica reels_skip_rate"))).toHaveLength(1);
  });

  it("without instagram_manage_insights: followers still come, the problem is named, nothing crashes", async () => {
    const { client } = fakeApi({ noInsights: true });
    const run = await collectInsights(client, POSTS, NOW);
    expect(run.followers).toBe(87);
    expect(run.profileViews).toBeNull();
    expect(run.problems.join("\n")).toMatch(/permission/);
  });

  it("the SQL fills the tables, and a second run the same day replaces that day's numbers", async () => {
    const db = testD1();
    const { client } = fakeApi();
    const run = await collectInsights(client, POSTS, NOW);
    db.sql.exec(insightsSql(run));
    db.sql.exec(insightsSql({ ...run, followers: 90, reels: [{ ...run.reels[0]!, values: { ...run.reels[0]!.values, views: 1600 } }] }));
    expect(db.sql.prepare("SELECT day, followers, profile_views FROM ig_account_daily ORDER BY day").all()).toEqual([
      { day: "2026-12-23", followers: null, profile_views: 41 },
      { day: "2026-12-24", followers: 90, profile_views: null },
    ]);
    expect(db.sql.prepare("SELECT media_id, views, avg_watch_ms, skip_rate FROM ig_media_daily").all()).toEqual([{ media_id: "101", views: 1600, avg_watch_ms: 8450, skip_rate: 41.5 }]);
    expect(db.sql.prepare("SELECT media_id, post_id FROM ig_media ORDER BY media_id").all()).toEqual([
      { media_id: "101", post_id: "video-16-fila-sc401" },
      { media_id: "104", post_id: null },
    ]);
    // A caption with a quote cannot break out of the SQL.
    expect(() => db.sql.exec(insightsSql({ ...run, reels: [{ ...run.reels[0]!, caption: "d'água'); DROP TABLE ig_media; --" }] }))).not.toThrow();
    expect(db.sql.prepare("SELECT COUNT(*) AS n FROM ig_media").get()).toEqual({ n: 2 });
  });

  it("small helpers", () => {
    expect(brasiliaDay(new Date("2026-12-24T02:59:00Z"))).toBe("2026-12-23");
    expect(firstLine("\n\n  Linha 1  \nLinha 2")).toBe("Linha 1");
    expect(insightValues([{ name: "views", values: [{ value: 3 }] }, { name: "x", total_value: { value: { a: 1 } } }, { name: "reach", values: [] }])).toEqual({ views: 3 });
    expect(REEL_METRICS).not.toContain("follows"); // not given for reels (Meta, 24/12/2026)
  });
});
