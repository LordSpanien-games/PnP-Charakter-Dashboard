import { describe, expect, it } from "vitest";
import { getEdgePool } from "../shadowrunRules";

describe("getEdgePool", () => {
  it("fehlende Ressource gilt als voller Pool", () => {
    expect(getEdgePool(undefined, 6)).toEqual({ current: 6, max: 6 });
  });

  it("behält den gespeicherten aktuellen Wert", () => {
    expect(getEdgePool({ current: 3, max: 6 }, 6)).toEqual({ current: 3, max: 6 });
  });

  it("folgt dem EDG-Attribut als Maximum", () => {
    expect(getEdgePool({ current: 3, max: 6 }, 7)).toEqual({ current: 4, max: 7 });
    expect(getEdgePool({ current: 3, max: 6 }, 5)).toEqual({ current: 2, max: 5 });
  });

  it("klemmt den aktuellen Wert auf 0..max", () => {
    expect(getEdgePool({ current: 99, max: 6 }, 6)).toEqual({ current: 6, max: 6 });
    expect(getEdgePool({ current: -4, max: 6 }, 6)).toEqual({ current: 0, max: 6 });
  });

  it("behandelt fehlende oder unbrauchbare Felder als voll", () => {
    expect(getEdgePool({ current: undefined, max: undefined }, 4)).toEqual({ current: 4, max: 4 });
    expect(getEdgePool({ current: 2 }, 4)).toEqual({ current: 2, max: 4 });
  });

  it("behandelt ein Attribut von 0 als leeren Pool", () => {
    expect(getEdgePool({ current: 3, max: 6 }, 0)).toEqual({ current: 0, max: 0 });
  });
});
