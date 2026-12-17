// Groups of sites, such as pollination, home hive or hive host. A group is saved
// on each entry, so it is in the backup file and the Excel export. These helpers
// fill it in for you from what the hive, or failing that its site, was last given.

// A choice in its own right: "this hive has no group", so it is not given one.
export const NO_GROUP = "No group";

const clean = (v) => String(v ?? "").trim();
const isNoGroup = (g) => clean(g).toLowerCase() === NO_GROUP.toLowerCase();

// The group on the latest entry matching `matches` that has one, or "".
function latestGroup(log, matches, { skipNoGroup }) {
  let best = null;
  for (const r of log) {
    if (!matches(r)) continue;
    const group = clean(r.Group);
    if (!group || (skipNoGroup && isNoGroup(group))) continue;
    const date = clean(r.Date);
    const id = r.id ?? 0;
    if (!best || date > best.date || (date === best.date && id >= best.id)) {
      best = { date, id, group };
    }
  }
  return best ? best.group : "";
}

// The group on the latest entry for that site, or "". "No group" does not count:
// it describes one hive, not the whole site.
export function groupForYard(log, yard) {
  const wanted = clean(yard).toLowerCase();
  if (!wanted) return "";
  return latestGroup(log, (r) => clean(r["Yard #"]).toLowerCase() === wanted, { skipNoGroup: true });
}

// The group on that hive's latest entry, including an explicit "No group".
export function groupForHive(log, yard, hive) {
  const site = clean(yard).toLowerCase();
  const wanted = clean(hive).toLowerCase();
  if (!site || !wanted) return "";
  return latestGroup(
    log,
    (r) => clean(r["Yard #"]).toLowerCase() === site && clean(r["Hive ID"]).toLowerCase() === wanted,
    { skipNoGroup: false },
  );
}

// What to fill in: the hive's own group, or else the site's.
export const suggestedGroup = (log, yard, hive) => groupForHive(log, yard, hive) || groupForYard(log, yard);

// Each group used so far, once, as it was last written, in alphabetical order.
export function groupSuggestions(log) {
  const byName = new Map();
  const ordered = [...log].sort(
    (a, b) => clean(a.Date).localeCompare(clean(b.Date)) || (a.id ?? 0) - (b.id ?? 0),
  );
  for (const r of ordered) {
    const group = clean(r.Group);
    if (group) byName.set(group.toLowerCase(), group);
  }
  return [...byName.values()].sort((a, b) => a.toLowerCase().localeCompare(b.toLowerCase()));
}

// What the Group box should say after the site or hive changes. A group filled in
// for you follows the hive; one you chose or typed yourself stays.
export function nextGroup({ prevGroup, prevYard, prevHive = "", newYard, newHive = "", log }) {
  const filledInForYou = prevGroup === "" || prevGroup === suggestedGroup(log, prevYard, prevHive);
  return filledInForYou ? suggestedGroup(log, newYard, newHive) : prevGroup;
}
