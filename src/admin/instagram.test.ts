import { describe, expect, it } from "vitest";
import { igVia } from "@/social/ig-links";
import { followerDays, igSource, igTraffic, reelStats } from "./instagram";
import { testD1 } from "./test-d1";

const day = (offset: number) => new Date(Date.now() + offset * 86_400_000).toISOString().slice(0, 10);

describe("reels performance in /admin", () => {
  it("each reel: latest numbers, ~1 day and ~7 days, followers around the post and what it brought to the site", async () => {
    const db = testD1();
    // Posted 10 days ago at 15:00 UTC (12h in Brasília).
    const posted = new Date(Date.parse(`${day(-10)}T15:00:00Z`)).toISOString();
    const at = (d: number, h = 9) => `${day(d)}T${String(h).padStart(2, "0")}:40:00.000Z`;
    db.sql.exec(`INSERT INTO ig_media (media_id, post_id, permalink, caption, posted_at) VALUES ('101', 'video-16-fila-sc401', 'https://www.instagram.com/reel/AAA/', 'Fila da SC-401', '${posted}'), ('102', NULL, NULL, 'Sem pasta', '${at(-1)}')`);
    db.sql.exec(
      `INSERT INTO ig_media_daily (day, media_id, taken_at, views, reach, likes, comments, saved, shares, avg_watch_ms, skip_rate) VALUES
       ('${day(-9)}', '101', '${at(-9, 2)}', 300, 250, 10, 1, 2, 1, 7000, 50),
       ('${day(-8)}', '101', '${at(-8)}', 900, 700, 30, 3, 8, 4, 7500, 45),
       ('${day(-3)}', '101', '${at(-3, 16)}', 1500, 1100, 60, 8, 20, 12, 8100, 42),
       ('${day(0)}', '101', '${at(0)}', 1600, 1150, 64, 9, 21, 13, 8450, 41.5)`,
    );
    db.sql.exec(`INSERT INTO ig_account_daily (day, followers) VALUES ('${day(-12)}', 50), ('${day(-11)}', 52), ('${day(-9)}', 61), ('${day(0)}', 87)`);
    db.sql.exec(`INSERT INTO events (day, event, destino, via, n) VALUES ('${day(-9)}', 'guia', 'florianopolis', '${igVia("video-16-fila-sc401")}', 7), ('${day(-9)}', 'guia', 'florianopolis', 'ig-bio-outro', 99)`);
    db.sql.exec(`INSERT INTO trips (id, created_hour, destino, via) VALUES ('aaaaaaaaaaaa', '${day(-9)}T12', 'florianopolis', '${igVia("video-16-fila-sc401")}')`);
    const [newer, reel] = await reelStats(db);
    expect(newer).toMatchObject({ mediaId: "102", now: null, day1: null, guideVisits: 0, trips: 0 });
    expect(reel).toMatchObject({
      postId: "video-16-fila-sc401",
      now: { views: 1600, saved: 21, avg_watch_ms: 8450 },
      // 2h UTC the next day is only 11 h after posting: "~1 day" is the 9h40 snapshot of day -8.
      day1: 900,
      day7: 1500,
      // From the day before the post (52) to the first snapshot from the day after (61).
      followersAround: 9,
      guideVisits: 7,
      trips: 1,
    });
  });

  it("followers per day with the gain against the previous snapshot (a skipped day just widens the gap)", async () => {
    const db = testD1();
    db.sql.exec(`INSERT INTO ig_account_daily (day, followers, profile_views, link_taps) VALUES ('${day(-3)}', 80, 10, 1), ('${day(-2)}', NULL, 12, 2), ('${day(-1)}', 84, NULL, NULL), ('${day(0)}', 87, NULL, NULL)`);
    expect(await followerDays(db)).toEqual([
      { day: day(-3), followers: 80, gained: null, profileViews: 10, linkTaps: 1 },
      { day: day(-2), followers: null, gained: null, profileViews: 12, linkTaps: 2 },
      { day: day(-1), followers: 84, gained: 4, profileViews: null, linkTaps: null },
      { day: day(0), followers: 87, gained: 3, profileViews: null, linkTaps: null },
    ]);
  });

  it("no data yet: empty lists, no error", async () => {
    const db = testD1();
    expect(await reelStats(db)).toEqual([]);
    expect(await followerDays(db)).toEqual([]);
  });
});

describe("Instagram on the site (24/12/2026: bio with the domain root, /ig for stories and comments)", () => {
  it("sorts each via into bio, /ig, story or other ig- links, and ignores the rest", () => {
    expect(igSource("l.instagram.com")).toBe("bio");
    expect(igSource("ig")).toBe("bio");
    expect(igSource("ig-bio-video-06-tpa-bombinhas")).toBe("ig");
    expect(igSource("ig-story-tpa")).toBe("story");
    expect(igSource("ig-reel-beto-carrero")).toBe("outros");
    expect(igSource("google.com")).toBeNull();
    expect(igSource("direto")).toBeNull();
  });

  it("counts /ig openings by arrival and the funnel per entry over the period", async () => {
    const db = testD1();
    db.sql.exec(`INSERT INTO events (day, event, destino, via, n) VALUES
      ('${day(0)}', 'ig', '-', 'l.instagram.com', 5), ('${day(-1)}', 'ig', '-', 'direto', 2), ('${day(0)}', 'ig', '-', 'ig-story-tpa', 1),
      ('${day(0)}', 'guia', 'bombinhas', 'ig-bio-video-06-tpa-bombinhas', 4), ('${day(0)}', 'inicio', 'bombinhas', 'ig-bio-video-06-tpa-bombinhas', 2),
      ('${day(0)}', 'roteiro', 'bombinhas', 'ig-bio-video-06-tpa-bombinhas', 1), ('${day(0)}', 'inicio', '-', 'l.instagram.com', 3),
      ('${day(0)}', 'roteiro', '-', 'l.instagram.com', 2), ('${day(0)}', 'guia', 'bombinhas', 'ig-story-tpa', 1),
      ('${day(0)}', 'inicio', '-', 'google.com', 50), ('${day(-40)}', 'inicio', '-', 'l.instagram.com', 9)`);
    const t = await igTraffic(db);
    expect(t.opens).toEqual({ app: 5, typed: 2, tagged: 1 });
    expect(t.bySource.ig).toEqual({ guides: 4, starts: 2, trips: 1 });
    expect(t.bySource.bio).toEqual({ guides: 0, starts: 3, trips: 2 });
    expect(t.bySource.story).toEqual({ guides: 1, starts: 0, trips: 0 });
  });
});
