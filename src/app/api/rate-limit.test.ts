import { describe, expect, it, vi } from "vitest";
import { ipKey, overLimit } from "./rate-limit";

const FROM = new Headers({ "cf-connecting-ip": "203.0.113.7" });

describe("rate limit per connection", () => {
  it("counts an IPv4 by itself and an IPv6 by its /64", () => {
    expect(ipKey("203.0.113.7")).toBe("203.0.113.7");
    expect(ipKey("2001:0db8:0:12::1")).toBe("2001:db8:0:12::/64");
    expect(ipKey("2001:DB8:0:12:aaaa:bbbb:cccc:dddd")).toBe("2001:db8:0:12::/64");
    expect(ipKey("2001:db8::1")).toBe("2001:db8:0:0::/64");
    expect(ipKey("2001:db8:0:13::1")).not.toBe(ipKey("2001:db8:0:12::1"));
    expect(ipKey(null)).toBeNull();
    expect(ipKey(" ")).toBeNull();
  });
  it("weighs the request and reports when the limit is passed", async () => {
    const limit = vi.fn(async () => ({ success: false }));
    expect(await overLimit({ limit }, FROM, 12)).toBe(true);
    expect(limit).toHaveBeenCalledWith({ key: "203.0.113.7", delta: 12 });
    expect(await overLimit({ limit: async () => ({ success: true }) }, FROM, 1)).toBe(false);
  });
  it("lets the request through without the binding, without the IP or on an error", async () => {
    const limit = vi.fn(async () => ({ success: false }));
    expect(await overLimit(undefined, FROM, 1)).toBe(false);
    expect(await overLimit({ limit }, new Headers(), 1)).toBe(false);
    expect(limit).not.toHaveBeenCalled();
    expect(await overLimit({ limit: () => Promise.reject(new Error("down")) }, FROM, 1)).toBe(false);
  });
});
