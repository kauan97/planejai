import { describe, expect, it } from "vitest";
import type { Candidate } from "../data/schemas";
import { readFileSync } from "node:fs";
import { destinationData } from "./data";

const floripa = destinationData("florianopolis").places;
const restaurants = JSON.parse(readFileSync("data/floripa/candidates/restaurant.json", "utf8")) as Candidate[];
import { isPresentable } from "./quality";

const place = (name: string, tags: Record<string, string> = {}) => ({ ...restaurants[0]!, name, tags }) as Candidate;

describe("presentable places", () => {
  it("drops unnamed, generic and institutional entries", () => {
    expect(isPresentable(place("mirante sudoeste"))).toBe(false);
    expect(isPresentable(place("Gastropub"))).toBe(false);
    expect(isPresentable(place("Restaurante Universitário"))).toBe(false);
    expect(isPresentable(place("Cantina", { operator: "Universidade Federal de Santa Catarina" }))).toBe(false);
    expect(isPresentable(place("Bar do Zé", { access: "private" }))).toBe(false);
  });

  it("keeps real names, including ones that start with a digit", () => {
    expect(isPresentable(place("Ostradamus"))).toBe(true);
    expect(isPresentable(place("39JurereByTheSea"))).toBe(true);
  });

  it("is applied to the data the engine reads", () => {
    // The runtime file keeps only presentable places (runtime.ts); access/operator tags are dropped there.
    const all = [...floripa.restaurant, ...floripa.bar, ...floripa.attraction];
    expect(all.length).toBeGreaterThan(100);
    expect(all.some((p) => /universit|refeit[óo]rio/i.test(p.name))).toBe(false);
  });
});
