// What to offer as buttons under the Site, Hive, Initials and Group boxes, built
// from what has already been logged, so a name is tapped rather than typed.

import { NO_GROUP, groupSuggestions } from "./groups.js";

export { NO_GROUP };

// The groups offered from the start, before any have been used.
export const DEFAULT_GROUPS = ["Pollination", "Home hive", "Hive host", "Early sites", "Late sites"];

const clean = (v) => String(v ?? "").trim();

// Newest entry first.
const newestFirst = (log) =>
  [...log].sort((a, b) => clean(b.Date).localeCompare(clean(a.Date)) || (b.id ?? 0) - (a.id ?? 0));

// Distinct values of one field, most recently used first. Each is spelled the way
// it was last written; capitals and spaces do not make a second one.
function recent(rows, read, limit) {
  const seen = new Map();
  for (const r of rows) {
    const value = read(r);
    if (value && !seen.has(value.toLowerCase())) seen.set(value.toLowerCase(), value);
  }
  return [...seen.values()].slice(0, limit);
}

export const recentSites = (log, limit = 8) =>
  recent(newestFirst(log), (r) => clean(r["Yard #"]), limit);

// The hives logged at one site, most recent first.
export function hivesAtSite(log, site, limit = 12) {
  const wanted = clean(site).toLowerCase();
  if (!wanted) return [];
  const here = newestFirst(log).filter((r) => clean(r["Yard #"]).toLowerCase() === wanted);
  return recent(here, (r) => clean(r["Hive ID"]), limit);
}

export const recentInitials = (log, limit = 6) =>
  recent(newestFirst(log), (r) => clean(r.Initials).toUpperCase(), limit);

// No group first, then the usual groups, then any group you made up.
export function groupChoices(log) {
  const known = new Set([NO_GROUP, ...DEFAULT_GROUPS].map((g) => g.toLowerCase()));
  const extras = groupSuggestions(log).filter((g) => !known.has(g.toLowerCase()));
  return [NO_GROUP, ...DEFAULT_GROUPS, ...extras];
}
