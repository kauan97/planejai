import { readFileSync } from "node:fs";
import { join } from "node:path";
import { describe, expect, it, vi } from "vitest";
import worker, { JOBS, REPO, dispatch, jobsFor, runCron } from "./index";

const ok = () => new Response(null, { status: 204 });

describe("roteirosc-cron", () => {
  it("wrangler.jsonc has exactly the crons of JOBS", () => {
    const raw = readFileSync(join(__dirname, "wrangler.jsonc"), "utf8").replace(/^\s*\/\/.*$/gm, "");
    const crons: string[] = JSON.parse(raw).triggers.crons;
    expect([...crons].sort()).toEqual([...new Set(JOBS.map((j) => j.cron))].sort());
  });

  it("publishes only in the posting windows: 11h45–12h45 and 17h45–18h45 BRT, every 15 min", () => {
    // Expand the crons (minute hour * * *) into BRT times.
    const times = JOBS.flatMap((job) => {
      const [min = "", hour = ""] = job.cron.split(" ");
      const mins = min.startsWith("*/") ? Array.from({ length: 60 / Number(min.slice(2)) }, (_, i) => i * Number(min.slice(2))) : min.split(",").map(Number);
      return hour.split(",").flatMap((h) => mins.map((m) => `${String(Number(h) - 3).padStart(2, "0")}:${String(m).padStart(2, "0")}`));
    });
    expect([...times].sort()).toEqual(["11:45", "12:00", "12:15", "12:30", "12:45", "17:45", "18:00", "18:15", "18:30", "18:45"]);
    expect(new Set(JOBS.map((j) => j.workflow))).toEqual(new Set(["publicar-social.yml"]));
    expect(jobsFor("45 14,20 * * *")).toHaveLength(1);
  });

  it("dispatches on main with the token", async () => {
    const fetchFn = vi.fn(async () => ok());
    const r = await dispatch("publicar-social.yml", "tok", fetchFn);
    expect(r).toEqual({ workflow: "publicar-social.yml", ok: true, status: 204 });
    const [url, init] = fetchFn.mock.calls[0] as unknown as [string, RequestInit];
    expect(url).toBe(`https://api.github.com/repos/${REPO}/actions/workflows/publicar-social.yml/dispatches`);
    expect(init.method).toBe("POST");
    expect(JSON.parse(init.body as string)).toEqual({ ref: "main" });
    expect((init.headers as Record<string, string>).Authorization).toBe("Bearer tok");
  });

  it("reports GitHub errors and network failures without throwing", async () => {
    const denied = await dispatch("x.yml", "tok", async () => new Response('{"message":"Bad credentials"}', { status: 401 }));
    expect(denied).toMatchObject({ ok: false, status: 401, detail: expect.stringContaining("Bad credentials") });
    const offline = await dispatch("x.yml", "tok", async () => {
      throw new Error("network down");
    });
    expect(offline).toMatchObject({ ok: false, status: 0, detail: "network down" });
  });

  it("does not call GitHub without the secret or for an unknown cron", async () => {
    const fetchFn = vi.fn(async () => ok());
    const err = vi.spyOn(console, "error").mockImplementation(() => {});
    expect(await runCron("45 14,20 * * *", {}, fetchFn)).toMatchObject([{ ok: false, detail: "sem GITHUB_TOKEN" }]);
    expect(await runCron("0 0 * * *", { GITHUB_TOKEN: "tok" }, fetchFn)).toEqual([]);
    expect(fetchFn).not.toHaveBeenCalled();
    err.mockRestore();
  });

  it("scheduled hands the dispatch to waitUntil", async () => {
    const work: Promise<unknown>[] = [];
    const spy = vi.spyOn(globalThis, "fetch").mockImplementation(async () => ok());
    const log = vi.spyOn(console, "log").mockImplementation(() => {});
    worker.scheduled({ cron: "45 14,20 * * *", scheduledTime: 0 }, { GITHUB_TOKEN: "tok" }, { waitUntil: (p) => work.push(p) });
    expect(await work[0]).toMatchObject([{ ok: true }]);
    expect(spy).toHaveBeenCalledOnce();
    spy.mockRestore();
    log.mockRestore();
    expect(worker.fetch().status).toBe(404);
  });
});
