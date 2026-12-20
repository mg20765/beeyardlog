import { describe, it, expect } from "vitest";
import {
  POPULATION_ORDER,
  seasonStartYear,
  seasonLabel,
  seasonMonths,
  seasonsInLog,
  entryGroup,
  entriesFor,
  checksPerMonth,
  broodByMonth,
  populationByMonth,
  mitePoints,
  treatmentFeedingByMonth,
  honeyByMonth,
} from "./season.js";

const row = (id, date, yard, hive, extra = {}) => ({
  id,
  Date: date,
  "Yard #": yard,
  "Hive ID": hive,
  ...extra,
});

describe("seasons run from 1 July to 30 June", () => {
  it("works out which season a date is in", () => {
    expect(seasonStartYear("2026-07-01")).toBe(2026);
    expect(seasonStartYear("2026-12-31")).toBe(2026);
    expect(seasonStartYear("2027-01-15")).toBe(2026);
    expect(seasonStartYear("2027-06-30")).toBe(2026);
    expect(seasonStartYear("2026-06-30")).toBe(2025);
  });

  it("gives nothing for a date it cannot read", () => {
    expect(seasonStartYear("")).toBeNull();
    expect(seasonStartYear("soon")).toBeNull();
    expect(seasonStartYear(undefined)).toBeNull();
  });

  it("labels a season with both years", () => {
    expect(seasonLabel(2026)).toBe("2026/27");
    expect(seasonLabel(2099)).toBe("2099/00");
  });

  it("lists its twelve months, July first", () => {
    const months = seasonMonths(2026);
    expect(months).toHaveLength(12);
    expect(months[0]).toEqual({ key: "2026-07", label: "Jul" });
    expect(months[5]).toEqual({ key: "2026-12", label: "Dec" });
    expect(months[6]).toEqual({ key: "2027-01", label: "Jan" });
    expect(months[11]).toEqual({ key: "2027-06", label: "Jun" });
  });

  it("lists the seasons you have data for, newest first, always with the current one", () => {
    const log = [row(1, "2025-10-01", "A", "1"), row(2, "2026-09-01", "A", "1")];
    expect(seasonsInLog(log, "2026-12-18")).toEqual([2026, 2025]);
    expect(seasonsInLog(log, "2027-02-01")).toEqual([2026, 2025]);
    expect(seasonsInLog([], "2026-12-18")).toEqual([2026]);
    expect(seasonsInLog([row(1, "2024-10-01", "A", "1")], "2026-12-18")).toEqual([2026, 2024]);
  });
});

describe("the group of an entry", () => {
  const log = [
    row(1, "2026-10-01", "Amb", "1", { Group: "Pollination" }),
    row(2, "2026-10-02", "Amb", "2", { Group: "" }),
    row(3, "2026-10-03", "Amb", "3", { Group: "No group" }),
    row(4, "2026-10-04", "Wnd", "1", {}),
  ];

  it("is the entry's own group", () => {
    expect(entryGroup(log, log[0])).toBe("Pollination");
  });

  it("falls back to the site's group when the entry has none", () => {
    expect(entryGroup(log, log[1])).toBe("Pollination");
  });

  it("keeps an explicit No group", () => {
    expect(entryGroup(log, log[2])).toBe("No group");
  });

  it("is empty when neither the entry nor its site has one", () => {
    expect(entryGroup(log, log[3])).toBe("");
  });
});

describe("entriesFor: the filters", () => {
  const log = [
    row(1, "2026-09-10", "Amb", "1", { Initials: "MG", Group: "Pollination" }),
    row(2, "2026-10-10", "Amb", "2", { Initials: "JB", Group: "Pollination" }),
    row(3, "2026-11-10", "Wnd", "1", { Initials: "MG", Group: "Home hive" }),
    row(4, "2025-11-10", "Wnd", "1", { Initials: "MG", Group: "Home hive" }),
    row(5, "bad", "Wnd", "9", {}),
  ];
  const ids = (list) => list.map((r) => r.id).sort();

  it("keeps the entries in the chosen season", () => {
    expect(ids(entriesFor(log, { season: 2026 }))).toEqual([1, 2, 3]);
    expect(ids(entriesFor(log, { season: 2025 }))).toEqual([4]);
  });

  it("narrows to a site, ignoring capitals", () => {
    expect(ids(entriesFor(log, { season: 2026, site: " amb " }))).toEqual([1, 2]);
  });

  it("narrows to a group", () => {
    expect(ids(entriesFor(log, { season: 2026, group: "home hive" }))).toEqual([3]);
  });

  it("narrows to a person", () => {
    expect(ids(entriesFor(log, { season: 2026, initials: "mg" }))).toEqual([1, 3]);
  });

  it("combines the filters, and skips entries with no usable date", () => {
    expect(ids(entriesFor(log, { season: 2026, site: "Amb", initials: "MG" }))).toEqual([1]);
    expect(ids(entriesFor(log, { season: 2026 }))).not.toContain(5);
  });

  it("an empty filter means everything", () => {
    expect(ids(entriesFor(log, { season: 2026, site: "", group: "", initials: "" }))).toEqual([1, 2, 3]);
  });
});

describe("the numbers behind each graph", () => {
  const months = seasonMonths(2026);
  const idx = (key) => months.findIndex((m) => m.key === key);

  const entries = [
    row(1, "2026-10-05", "Amb", "1", { "Brood Coverage %": "20", Population: "Low", Treatments: "Oxalic acid", Feeding: "" }),
    row(2, "2026-10-20", "Amb", "2", { "Brood Coverage %": "30", Population: "Medium", Treatments: "", Feeding: "Syrup" }),
    row(3, "2026-11-02", "Wnd", "1", { "Brood Coverage %": "", Population: "Heavy", "Other Treatment": "Thyme", "Other Feed": "" }),
    row(4, "2026-11-15", "Wnd", "2", { "Brood Coverage %": "50", Population: "Heavy", Treatments: "Apivar", Feeding: "Patties" }),
    row(5, "2026-11-20", "Wnd", "3", { "Brood Coverage %": "abc", Population: "Gigantic" }),
  ];

  it("counts checks per month", () => {
    const counts = checksPerMonth(entries, months);
    expect(counts).toHaveLength(12);
    expect(counts[idx("2026-10")]).toBe(2);
    expect(counts[idx("2026-11")]).toBe(3);
    expect(counts[idx("2026-07")]).toBe(0);
  });

  it("ignores entries outside the months it is given", () => {
    const outside = [row(9, "2027-08-01", "A", "1")];
    expect(checksPerMonth(outside, months).every((n) => n === 0)).toBe(true);
  });

  it("averages brood coverage per month, from the entries that have a number", () => {
    const brood = broodByMonth(entries, months);
    expect(brood[idx("2026-10")]).toEqual({ average: 25, count: 2 });
    expect(brood[idx("2026-11")]).toEqual({ average: 50, count: 1 });
    expect(brood[idx("2026-12")]).toEqual({ average: null, count: 0 });
  });

  it("counts population Low, Medium and Heavy per month, and ignores other words", () => {
    expect(POPULATION_ORDER).toEqual(["Low", "Medium", "Heavy"]);
    const pop = populationByMonth(entries, months);
    expect(pop[idx("2026-10")]).toEqual({ Low: 1, Medium: 1, Heavy: 0 });
    expect(pop[idx("2026-11")]).toEqual({ Low: 0, Medium: 0, Heavy: 2 });
  });

  it("counts the checks with a treatment, and the checks with feeding, per month", () => {
    const tf = treatmentFeedingByMonth(entries, months);
    expect(tf[idx("2026-10")]).toEqual({ treatment: 1, feeding: 1 });
    expect(tf[idx("2026-11")]).toEqual({ treatment: 2, feeding: 1 }); // Thyme counts as a treatment
  });

  it("totals the honey taken per month, ignoring anything that is not a number", () => {
    const honey = [
      row(1, "2026-12-05", "A", "1", { "Honey (kg)": "12.5" }),
      row(2, "2026-12-20", "A", "2", { "Honey (kg)": "7" }),
      row(3, "2027-01-02", "A", "3", { "Honey (kg)": "lots" }),
    ];
    const kg = honeyByMonth(honey, months);
    expect(kg[idx("2026-12")]).toBe(19.5);
    expect(kg[idx("2027-01")]).toBe(0);
    expect(honeyByMonth(entries, months).every((n) => n === 0)).toBe(true);
  });
});

describe("mitePoints", () => {
  const entries = [
    row(1, "2026-11-12", "Amb", "Tovy", { "Mites per 100 Bees": "1.7" }),
    row(2, "2026-10-21", "Amb", "Tovy", { "Mites per 100 Bees": "0.7" }),
    row(3, "2026-11-17", "Union", "Union", { "Mites per 100 Bees": "5" }),
    row(4, "2026-11-18", "Wnd", "1", { "Mites per 100 Bees": "3" }),
    row(5, "2026-11-19", "Wnd", "2", { "Mites per 100 Bees": "" }),
    row(6, "2026-11-20", "Wnd", "3", { "Mites per 100 Bees": "n/a" }),
  ];

  it("lists each mite result with its date, in date order", () => {
    const points = mitePoints(entries);
    expect(points.map((p) => p.value)).toEqual([0.7, 1.7, 5, 3]);
    expect(points[0]).toMatchObject({ date: "2026-10-21", site: "Amb", hive: "Tovy" });
  });

  it("marks the ones at or over the treatment level", () => {
    const points = mitePoints(entries);
    expect(points.map((p) => p.over)).toEqual([false, false, true, true]);
  });

  it("is empty when there are no results", () => {
    expect(mitePoints([row(1, "2026-11-12", "A", "1")])).toEqual([]);
  });
});
