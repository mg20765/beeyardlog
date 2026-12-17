// Tidying names across many entries at once: fixing a typo in a group, joining two
// spellings of a site, giving a whole site a group. Each function only WORKS OUT
// what would change and returns it; nothing is saved here, so the screen can show
// "this will change 3 entries" before anything is touched.

import { hiveKey } from "./hiveStatus.js";

const COLUMN = { site: "Yard #", hive: "Hive ID", initials: "Initials", group: "Group" };

const clean = (v) => String(v ?? "").trim();
const same = (a, b) => clean(a).toLowerCase() === clean(b).toLowerCase();
const tidyValue = (field, v) => (field === "initials" ? clean(v).toUpperCase() : clean(v));
const keyOf = (r) => hiveKey(r["Yard #"], r["Hive ID"], r.Initials);

// A hive is only named within its site, so hives are looked at one site at a time.
function inScope(r, field, site) {
  return field !== "hive" || (clean(site) !== "" && same(r["Yard #"], site));
}

// The names in use for one field, with how many entries use each, most used first.
// Different capitals count as one name, spelled the way it is most often written.
export function fieldValues(log, field, { site } = {}) {
  const column = COLUMN[field];
  const byName = new Map(); // lowercase name -> Map(spelling -> entries)
  for (const r of log) {
    if (!inScope(r, field, site)) continue;
    const spelling = clean(r[column]);
    if (!spelling) continue;
    const spellings = byName.get(spelling.toLowerCase()) ?? new Map();
    spellings.set(spelling, (spellings.get(spelling) ?? 0) + 1);
    byName.set(spelling.toLowerCase(), spellings);
  }
  return [...byName.values()]
    .map((spellings) => {
      const ordered = [...spellings.entries()]
        .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0]))
        .map(([s]) => s);
      const count = [...spellings.values()].reduce((a, b) => a + b, 0);
      return { value: tidyValue(field, ordered[0]), count, spellings: ordered };
    })
    .sort((a, b) => b.count - a.count || a.value.localeCompare(b.value));
}

const change = (r, column, value) => ({ id: r.id, before: r, after: { ...r, [column]: value } });

// Every entry that uses `from` (in any capitals) for this field, changed to `to`.
// For a hive, `site` says which site's hive. Entries that already say exactly `to`
// are left alone. Returns [{ id, before, after }].
export function planRename(log, field, from, to, { site } = {}) {
  const column = COLUMN[field];
  const target = tidyValue(field, to);
  if (!clean(from) || !target) return [];
  return log
    .filter((r) => inScope(r, field, site) && same(r[column], from) && clean(r[column]) !== target)
    .map((r) => change(r, column, target));
}

// Gives every entry at a site the same group.
export function planSetGroup(log, site, group) {
  const wanted = clean(group);
  if (!clean(site) || !wanted) return [];
  return log
    .filter((r) => same(r["Yard #"], site) && clean(r.Group) !== wanted)
    .map((r) => change(r, "Group", wanted));
}

// Hives put on hold are remembered by name. When a rename changes every entry of
// a hive, its hold moves to the new name; if some entries keep the old name, the
// hold stays with them. No duplicates are left when two names are joined.
export function remapUntracked(list, plan, log) {
  if (plan.length === 0) return list;
  const changed = new Set(plan.map((p) => p.id));
  const stillThere = new Set(log.filter((r) => !changed.has(r.id)).map(keyOf));
  const moves = new Map();
  for (const { before, after } of plan) {
    const from = keyOf(before);
    const to = keyOf(after);
    if (from !== to && !stillThere.has(from)) moves.set(from, to);
  }
  const out = [];
  for (const key of list) {
    const next = moves.get(key) ?? key;
    if (!out.includes(next)) out.push(next);
  }
  return out;
}
