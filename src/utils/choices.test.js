import { describe, it, expect } from "vitest";
import {
  NO_GROUP,
  DEFAULT_GROUPS,
  recentSites,
  hivesAtSite,
  recentInitials,
  groupChoices,
} from "./choices.js";

const row = (id, date, yard, hive, extra = {}) => ({
  id,
  Date: date,
  "Yard #": yard,
  "Hive ID": hive,
  ...extra,
});

const log = [
  row(1, "2026-11-01", "Amb", "Dino", { Initials: "MG", Group: "Pollination" }),
  row(2, "2026-11-05", "Wnd", "1", { Initials: "JB", Group: "Home hive" }),
  row(3, "2026-11-09", "Amb", "Tovy", { Initials: "MG", Group: "Pollination" }),
  row(4, "2026-11-02", "Kaputahi", "2", { Initials: "", Group: "" }),
  row(5, "2026-10-01", "amb", "Moustache", { Initials: "mg" }),
];

describe("the buttons to choose from", () => {
  it("lists the sites you have used, most recently used first", () => {
    expect(recentSites(log)).toEqual(["Amb", "Wnd", "Kaputahi"]);
  });

  it("lists each site once, whatever the capitals", () => {
    expect(recentSites(log).filter((s) => s.toLowerCase() === "amb")).toHaveLength(1);
  });

  it("keeps the number of buttons down", () => {
    const many = Array.from({ length: 30 }, (_, i) => row(i + 1, "2026-11-01", `Site${i}`, "1"));
    expect(recentSites(many, 8)).toHaveLength(8);
  });

  it("lists only the hives at the site you chose, most recent first", () => {
    expect(hivesAtSite(log, "Amb")).toEqual(["Tovy", "Dino", "Moustache"]);
    expect(hivesAtSite(log, " wnd ")).toEqual(["1"]);
  });

  it("has no hives for a site with no entries, or no site", () => {
    expect(hivesAtSite(log, "Nowhere")).toEqual([]);
    expect(hivesAtSite(log, "")).toEqual([]);
  });

  it("lists the initials in use, in capitals, most recent first", () => {
    expect(recentInitials(log)).toEqual(["MG", "JB"]);
  });

  it("has no initials when nobody uses them", () => {
    expect(recentInitials([row(1, "2026-11-01", "A", "1")])).toEqual([]);
  });
});

describe("groupChoices", () => {
  it("starts with No group, then the usual groups, even with nothing logged", () => {
    expect(NO_GROUP).toBe("No group");
    expect(DEFAULT_GROUPS).toEqual(["Pollination", "Home hive", "Hive host", "Early sites", "Late sites"]);
    expect(groupChoices([])).toEqual([NO_GROUP, ...DEFAULT_GROUPS]);
  });

  it("adds a group you made up, after the usual ones", () => {
    const withOrchard = [...log, row(6, "2026-11-10", "Z", "1", { Group: "Orchard" })];
    expect(groupChoices(withOrchard)).toEqual([NO_GROUP, ...DEFAULT_GROUPS, "Orchard"]);
  });

  it("does not list a usual group twice, whatever the capitals", () => {
    const lower = [row(1, "2026-11-01", "A", "1", { Group: "pollination" })];
    expect(groupChoices(lower).filter((g) => g.toLowerCase() === "pollination")).toHaveLength(1);
  });

  it("does not list No group twice", () => {
    const none = [row(1, "2026-11-01", "A", "1", { Group: "no group" })];
    expect(groupChoices(none).filter((g) => g.toLowerCase() === "no group")).toHaveLength(1);
  });
});
