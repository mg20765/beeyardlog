import { describe, it, expect } from "vitest";
import { fieldValues, planRename, planSetGroup, remapUntracked } from "./tidy.js";
import { hiveKey } from "./hiveStatus.js";

const row = (id, yard, hive, extra = {}) => ({
  id,
  Date: "2026-12-01",
  "Yard #": yard,
  "Hive ID": hive,
  ...extra,
});

const log = [
  row(1, "Amb", "Dino", { Initials: "MG", Group: "Pollnation" }),
  row(2, "Amb", "Tovy", { Initials: "MG", Group: "Pollnation" }),
  row(3, "Amb", "Dino", { Initials: "mg", Group: "pollination" }),
  row(4, "Wnd", "1", { Initials: "", Group: "Home hive" }),
  row(5, "Woodlau", "Woodlau", { Group: "Home hive" }),
  row(6, "Alport", "Alport", { Group: "Home hive" }),
  row(7, "Wnnd", "2", {}),
  row(8, "Kokako", "1", { Group: "home hive" }),
];

describe("fieldValues: the names in use, with how many entries use each", () => {
  it("lists the groups, most used first, and treats different capitals as one name", () => {
    expect(fieldValues(log, "group").map((g) => [g.value, g.count])).toEqual([
      ["Home hive", 4],
      ["Pollnation", 2],
      ["pollination", 1],
    ]);
  });

  it("uses the most common spelling as the name, and keeps the other spellings", () => {
    const home = fieldValues(log, "group")[0];
    expect(home.value).toBe("Home hive");
    expect(home.spellings).toEqual(["Home hive", "home hive"]);
  });

  it("lists the sites", () => {
    expect(fieldValues(log, "site").map((s) => s.value).sort()).toEqual([
      "Alport",
      "Amb",
      "Kokako",
      "Wnd",
      "Wnnd",
      "Woodlau",
    ]);
  });

  it("lists the initials in capitals, joining different capitals", () => {
    expect(fieldValues(log, "initials")).toEqual([{ value: "MG", count: 3, spellings: ["MG", "mg"] }]);
  });

  it("lists the hives at one site only", () => {
    expect(fieldValues(log, "hive", { site: "Amb" }).map((h) => [h.value, h.count])).toEqual([
      ["Dino", 2],
      ["Tovy", 1],
    ]);
    expect(fieldValues(log, "hive", { site: " amb " })).toHaveLength(2);
  });

  it("has no hives without a site, and ignores empty values", () => {
    expect(fieldValues(log, "hive")).toEqual([]);
    expect(fieldValues(log, "initials").every((v) => v.value !== "")).toBe(true);
  });
});

describe("planRename", () => {
  it("changes every entry that uses the name", () => {
    const plan = planRename(log, "group", "Pollnation", "Pollination");
    expect(plan.map((p) => p.id).sort()).toEqual([1, 2]);
    expect(plan.every((p) => p.after.Group === "Pollination")).toBe(true);
  });

  it("matches the old name whatever its capitals", () => {
    const plan = planRename(log, "group", "HOME HIVE", "Home hive");
    expect(plan.map((p) => p.id)).toEqual([8]); // the others already say "Home hive"
  });

  it("when only the capitals differ, changes just the entries that need it", () => {
    expect(planRename(log, "group", "pollination", "Pollination").map((p) => p.id)).toEqual([3]);
  });

  it("leaves entries that already have exactly the new name alone", () => {
    expect(planRename(log, "group", "Pollnation", "pollination").map((p) => p.id).sort()).toEqual([1, 2]);
    expect(planRename(log, "group", "Home hive", "Home hive").map((p) => p.id)).toEqual([8]);
  });

  it("keeps everything else in the entry as it was", () => {
    const [first] = planRename(log, "group", "Pollnation", "Pollination");
    expect(first.before.Group).toBe("Pollnation");
    expect({ ...first.after, Group: "Pollnation" }).toEqual(first.before);
  });

  it("does not change the log it was given", () => {
    const copy = JSON.parse(JSON.stringify(log));
    planRename(log, "group", "Pollnation", "Pollination");
    expect(log).toEqual(copy);
  });

  it("renames a site", () => {
    const plan = planRename(log, "site", "Wnnd", "Wnd");
    expect(plan.map((p) => p.id)).toEqual([7]);
    expect(plan[0].after["Yard #"]).toBe("Wnd");
  });

  it("renames a hive at one site only", () => {
    const plan = planRename(log, "hive", "Dino", "Dinosaur", { site: "Amb" });
    expect(plan.map((p) => p.id).sort()).toEqual([1, 3]);
    expect(planRename(log, "hive", "Dino", "Dinosaur", { site: "Wnd" })).toEqual([]);
  });

  it("writes initials in capitals", () => {
    const plan = planRename(log, "initials", "MG", "mj");
    expect(plan.length).toBe(3);
    expect(plan.every((p) => p.after.Initials === "MJ")).toBe(true);
  });

  it("trims the new name", () => {
    expect(planRename(log, "group", "Pollnation", "  Pollination  ")[0].after.Group).toBe("Pollination");
  });

  it("does nothing without a name to change or a new name", () => {
    expect(planRename(log, "group", "", "Pollination")).toEqual([]);
    expect(planRename(log, "group", "Pollnation", "   ")).toEqual([]);
    expect(planRename(log, "group", "Nothing like it", "Pollination")).toEqual([]);
  });

  it("a hive rename needs a site", () => {
    expect(planRename(log, "hive", "Dino", "Dinosaur")).toEqual([]);
  });
});

describe("planSetGroup", () => {
  it("sets the group on every entry at the site", () => {
    const plan = planSetGroup(log, "Woodlau", "Hive host");
    expect(plan.map((p) => p.id)).toEqual([5]);
    expect(plan[0].after.Group).toBe("Hive host");
  });

  it("skips entries that already have that group, and entries at other sites", () => {
    const plan = planSetGroup(log, "Amb", "Pollnation");
    expect(plan.map((p) => p.id)).toEqual([3]); // 1 and 2 already say "Pollnation"
  });

  it("ignores capitals in the site, and does nothing without a site or a group", () => {
    expect(planSetGroup(log, " woodlau ", "Hive host")).toHaveLength(1);
    expect(planSetGroup(log, "", "Hive host")).toEqual([]);
    expect(planSetGroup(log, "Woodlau", " ")).toEqual([]);
  });

  it("can set No group", () => {
    expect(planSetGroup(log, "Woodlau", "No group")[0].after.Group).toBe("No group");
  });
});

describe("remapUntracked: hives on hold stay on hold after a rename", () => {
  it("moves a hold to the hive's new name when all its entries were renamed", () => {
    const plan = planRename(log, "hive", "Dino", "Dinosaur", { site: "Amb" });
    const remapped = remapUntracked([hiveKey("Amb", "Dino", "MG")], plan, log);
    expect(remapped).toEqual([hiveKey("Amb", "Dinosaur", "MG")]);
  });

  it("moves a hold when a whole site is renamed", () => {
    const plan = planRename(log, "site", "Wnnd", "Wnd");
    expect(remapUntracked([hiveKey("Wnnd", "2")], plan, log)).toEqual([hiveKey("Wnd", "2")]);
  });

  it("leaves the hold where it is when some entries of that hive were not renamed", () => {
    const partial = planRename(log, "hive", "Dino", "Dinosaur", { site: "Amb" }).slice(0, 1);
    const remapped = remapUntracked([hiveKey("Amb", "Dino", "MG")], partial, log);
    // The other Dino entry still has the old name, so the hold stays with it.
    expect(remapped).toEqual([hiveKey("Amb", "Dino", "MG")]);
  });

  it("does not touch holds on other hives", () => {
    const plan = planRename(log, "site", "Wnnd", "Wnd");
    expect(remapUntracked([hiveKey("Amb", "Tovy", "MG")], plan, log)).toEqual([hiveKey("Amb", "Tovy", "MG")]);
  });

  it("has no duplicates when two names are joined", () => {
    const joined = [row(1, "Amb", "Dino"), row(2, "Amb", "Dinosaur")];
    const plan = planRename(joined, "hive", "Dino", "Dinosaur", { site: "Amb" });
    const remapped = remapUntracked([hiveKey("Amb", "Dino"), hiveKey("Amb", "Dinosaur")], plan, joined);
    expect(remapped).toEqual([hiveKey("Amb", "Dinosaur")]);
  });

  it("does nothing when nothing was renamed", () => {
    expect(remapUntracked(["a|b"], [], log)).toEqual(["a|b"]);
  });

  it("does not change the list it was given", () => {
    const list = [hiveKey("Wnnd", "2")];
    const plan = planRename(log, "site", "Wnnd", "Wnd");
    remapUntracked(list, plan, log);
    expect(list).toEqual([hiveKey("Wnnd", "2")]);
  });
});
