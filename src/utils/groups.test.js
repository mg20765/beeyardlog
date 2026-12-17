import { describe, it, expect } from "vitest";
import { groupForYard, groupForHive, suggestedGroup, groupSuggestions, nextGroup } from "./groups.js";

const row = (id, date, yard, group) => ({ id, Date: date, "Yard #": yard, "Hive ID": "H", Group: group });

const log = [
  row(1, "2026-10-01", "Amb", "Pollination"),
  row(2, "2026-10-10", "Amb", "Early sites"), // the latest for Amb
  row(3, "2026-10-05", "Kokako", "Late sites"),
  row(4, "2026-10-06", "Wnd", ""),
];

describe("groupForYard", () => {
  it("gives the group on the latest entry for that yard", () => {
    expect(groupForYard(log, "Amb")).toBe("Early sites");
    expect(groupForYard(log, "Kokako")).toBe("Late sites");
  });

  it("ignores capitals and spaces in the yard name", () => {
    expect(groupForYard(log, "  amb ")).toBe("Early sites");
  });

  it("skips entries with no group", () => {
    expect(groupForYard([...log, row(5, "2026-10-20", "Amb", "")], "Amb")).toBe("Early sites");
  });

  it("is empty for a yard with no group, or no yard", () => {
    expect(groupForYard(log, "Wnd")).toBe("");
    expect(groupForYard(log, "Unknown")).toBe("");
    expect(groupForYard(log, "")).toBe("");
  });
});

describe("groupSuggestions", () => {
  it("lists each group once, in order, ignoring capitals", () => {
    const more = [...log, row(5, "2026-10-12", "Wnd", "pollination")];
    expect(groupSuggestions(more)).toEqual(["Early sites", "Late sites", "pollination"]);
  });

  it("is empty when no entry has a group", () => {
    expect(groupSuggestions([row(1, "2026-10-01", "A", "")])).toEqual([]);
  });
});

describe("nextGroup", () => {
  it("fills in the yard's group when nothing has been chosen", () => {
    expect(nextGroup({ prevGroup: "", prevYard: "", newYard: "Kokako", log })).toBe("Late sites");
  });

  it("moves to the new yard's group when the old one was filled in for you", () => {
    expect(nextGroup({ prevGroup: "Early sites", prevYard: "Amb", newYard: "Kokako", log })).toBe("Late sites");
  });

  it("clears a group that was filled in for you when the new yard has none", () => {
    expect(nextGroup({ prevGroup: "Early sites", prevYard: "Amb", newYard: "Wnd", log })).toBe("");
  });

  it("keeps a group you typed yourself", () => {
    expect(nextGroup({ prevGroup: "Orchard", prevYard: "Amb", newYard: "Kokako", log })).toBe("Orchard");
  });
});

const hiveRow = (id, date, yard, hive, group) => ({ id, Date: date, "Yard #": yard, "Hive ID": hive, Group: group });

describe("the group follows the hive", () => {
  const log2 = [
    hiveRow(1, "2026-10-01", "Amb", "Dino", "Pollination"),
    hiveRow(2, "2026-10-02", "Amb", "Moustache", "Home hive"),
    hiveRow(3, "2026-10-20", "Amb", "Dino", "Hive host"), // Dino's latest
    hiveRow(4, "2026-10-03", "Amb", "Tovy", "No group"),
  ];

  it("groupForHive gives the group on that hive's latest entry", () => {
    expect(groupForHive(log2, "Amb", "Dino")).toBe("Hive host");
    expect(groupForHive(log2, "Amb", "Moustache")).toBe("Home hive");
  });

  it("groupForHive keeps an explicit No group", () => {
    expect(groupForHive(log2, "Amb", "Tovy")).toBe("No group");
  });

  it("groupForHive ignores capitals and spaces, and is empty for an unknown hive", () => {
    expect(groupForHive(log2, " amb ", " DINO ")).toBe("Hive host");
    expect(groupForHive(log2, "Amb", "Nobody")).toBe("");
    expect(groupForHive(log2, "Amb", "")).toBe("");
    expect(groupForHive(log2, "", "Dino")).toBe("");
  });

  it("groupForYard does not use No group as the site's group", () => {
    const onlyNone = [hiveRow(1, "2026-10-01", "Z", "1", "No group")];
    expect(groupForYard(onlyNone, "Z")).toBe("");
  });

  it("suggestedGroup uses the hive first, then the site", () => {
    expect(suggestedGroup(log2, "Amb", "Dino")).toBe("Hive host");
    expect(suggestedGroup(log2, "Amb", "Tovy")).toBe("No group");
    // A new hive at a site with groups: the site's latest real group.
    expect(suggestedGroup(log2, "Amb", "Brand new")).toBe("Hive host");
    expect(suggestedGroup(log2, "Nowhere", "1")).toBe("");
  });

  it("nextGroup follows the hive when it changes", () => {
    expect(
      nextGroup({ prevGroup: "Hive host", prevYard: "Amb", prevHive: "Dino", newYard: "Amb", newHive: "Moustache", log: log2 }),
    ).toBe("Home hive");
  });

  it("nextGroup keeps a group you typed yourself when the hive changes", () => {
    expect(
      nextGroup({ prevGroup: "Orchard", prevYard: "Amb", prevHive: "Dino", newYard: "Amb", newHive: "Moustache", log: log2 }),
    ).toBe("Orchard");
  });
});
