import { describe, it, expect } from "vitest";
import { niceTicks, bandCentre, scaleY, columnPath, dayPosition } from "./chartScale.js";

describe("niceTicks: tidy numbers up the side of a chart", () => {
  it("rounds up to a clean top, with about four steps", () => {
    expect(niceTicks(13)).toEqual({ max: 15, ticks: [0, 5, 10, 15] });
    expect(niceTicks(3)).toEqual({ max: 3, ticks: [0, 1, 2, 3] });
    expect(niceTicks(7)).toEqual({ max: 8, ticks: [0, 2, 4, 6, 8] });
    expect(niceTicks(100)).toEqual({ max: 100, ticks: [0, 20, 40, 60, 80, 100] });
  });

  it("copes with small and fractional tops without rounding errors", () => {
    expect(niceTicks(0.7)).toEqual({ max: 0.8, ticks: [0, 0.2, 0.4, 0.6, 0.8] });
    expect(niceTicks(3.6)).toEqual({ max: 4, ticks: [0, 1, 2, 3, 4] });
  });

  it("gives a sensible chart for nothing, or for rubbish", () => {
    expect(niceTicks(0)).toEqual({ max: 1, ticks: [0, 1] });
    expect(niceTicks(-5)).toEqual({ max: 1, ticks: [0, 1] });
    expect(niceTicks(NaN)).toEqual({ max: 1, ticks: [0, 1] });
  });
});

describe("niceTicks for counts", () => {
  it("never marks a part of a whole number", () => {
    expect(niceTicks(1, { whole: true })).toEqual({ max: 1, ticks: [0, 1] });
    expect(niceTicks(2, { whole: true })).toEqual({ max: 2, ticks: [0, 1, 2] });
    expect(niceTicks(0.4, { whole: true })).toEqual({ max: 1, ticks: [0, 1] });
    expect(niceTicks(7, { whole: true })).toEqual({ max: 8, ticks: [0, 2, 4, 6, 8] });
  });
});

describe("bandCentre: where each month sits across the chart", () => {
  it("puts each band's centre half a band in", () => {
    expect(bandCentre(0, 12, 30, 240)).toBe(40); // bands are 20 wide
    expect(bandCentre(11, 12, 30, 240)).toBe(260);
  });
});

describe("scaleY: turns a value into a position, with 0 at the bottom", () => {
  it("maps 0 to the bottom and the top value to the top", () => {
    expect(scaleY(0, 10, 20, 100)).toBe(120);
    expect(scaleY(10, 10, 20, 100)).toBe(20);
    expect(scaleY(5, 10, 20, 100)).toBe(70);
  });
});

describe("columnPath: a column with a rounded top and a flat bottom", () => {
  it("draws nothing for a column of no height", () => {
    expect(columnPath(10, 100, 20, 0, 4)).toBe("");
  });

  it("starts at the baseline and has a rounded top", () => {
    const d = columnPath(10, 80, 20, 20, 4);
    expect(d.startsWith("M10,100")).toBe(true);
    expect(d).toContain("Q");
    expect(d.endsWith("Z")).toBe(true);
  });

  it("makes the rounding smaller for a very short column", () => {
    const d = columnPath(10, 98, 20, 2, 4);
    expect(d).not.toBe("");
    expect(d).not.toMatch(/NaN/);
  });
});

describe("dayPosition: where a date falls along a season", () => {
  it("is 0 on the first day of the season and 1 on the last", () => {
    expect(dayPosition("2026-07-01", 2026)).toBe(0);
    expect(dayPosition("2027-06-30", 2026)).toBe(1);
  });

  it("puts a date in the middle in the middle", () => {
    const p = dayPosition("2026-12-31", 2026);
    expect(p).toBeGreaterThan(0.45);
    expect(p).toBeLessThan(0.55);
  });

  it("is null for a date that is not in the season", () => {
    expect(dayPosition("2025-12-01", 2026)).toBeNull();
    expect(dayPosition("nonsense", 2026)).toBeNull();
  });
});
