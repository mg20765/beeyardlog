// The numbers behind the Season graphs. A beekeeping season runs from 1 July to
// 30 June, so "2026/27" is July 2026 to June 2027. Everything here works on the
// saved log entries and gives back plain numbers; drawing is done elsewhere.

import { groupForYard } from "./groups.js";
import { isAtOrAboveThreshold } from "./mites.js";

export const POPULATION_ORDER = ["Low", "Medium", "Heavy"];

const MONTH_NAMES = [
  "Jan",
  "Feb",
  "Mar",
  "Apr",
  "May",
  "Jun",
  "Jul",
  "Aug",
  "Sep",
  "Oct",
  "Nov",
  "Dec",
];

const clean = (v) => String(v ?? "").trim();
const lower = (v) => clean(v).toLowerCase();

// "2026-11-05" -> { year: 2026, month: 11 }, or null when it isn't a date.
function parseDate(date) {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(clean(date));
  if (!m) return null;
  const month = Number(m[2]);
  if (month < 1 || month > 12) return null;
  return { year: Number(m[1]), month };
}

// The year a season starts in: July 2026 to June 2027 is season 2026.
export function seasonStartYear(date) {
  const d = parseDate(date);
  if (!d) return null;
  return d.month >= 7 ? d.year : d.year - 1;
}

export function seasonLabel(startYear) {
  return `${startYear}/${String((startYear + 1) % 100).padStart(2, "0")}`;
}

// The twelve months of a season, July first.
export function seasonMonths(startYear) {
  return Array.from({ length: 12 }, (_, i) => {
    const month = ((6 + i) % 12) + 1;
    const year = month >= 7 ? startYear : startYear + 1;
    return {
      key: `${year}-${String(month).padStart(2, "0")}`,
      label: MONTH_NAMES[month - 1],
    };
  });
}

// Every season you have entries for, plus the current one, newest first.
export function seasonsInLog(log, today) {
  const seasons = new Set();
  const current = seasonStartYear(today);
  if (current != null) seasons.add(current);
  for (const r of log) {
    const s = seasonStartYear(r.Date);
    if (s != null) seasons.add(s);
  }
  return [...seasons].sort((a, b) => b - a);
}

// An entry's own group, or failing that its site's. An explicit "No group" stays.
export function entryGroup(log, entry) {
  return clean(entry.Group) || groupForYard(log, entry["Yard #"]);
}

// The entries to graph: in the chosen season, narrowed by site, group and person.
// An empty filter means everything.
export function entriesFor(
  log,
  { season, site = "", group = "", initials = "" } = {},
) {
  return log.filter((r) => {
    const s = seasonStartYear(r.Date);
    if (s == null) return false;
    if (season != null && s !== season) return false;
    if (site && lower(r["Yard #"]) !== lower(site)) return false;
    if (initials && lower(r.Initials) !== lower(initials)) return false;
    if (group && lower(entryGroup(log, r)) !== lower(group)) return false;
    return true;
  });
}

// Group entries under the month they happened in, in the order of `months`.
function byMonth(entries, months) {
  const buckets = new Map(months.map((m) => [m.key, []]));
  for (const r of entries) {
    const bucket = buckets.get(clean(r.Date).slice(0, 7));
    if (bucket) bucket.push(r);
  }
  return months.map((m) => buckets.get(m.key));
}

// A number from plain digits (with an optional decimal part), or null.
const toNumber = (v) =>
  /^\d+(\.\d+)?$/.test(clean(v)) ? Number(clean(v)) : null;

export const checksPerMonth = (entries, months) =>
  byMonth(entries, months).map((list) => list.length);

export function broodByMonth(entries, months) {
  return byMonth(entries, months).map((list) => {
    const values = list
      .map((r) => toNumber(r["Brood Coverage %"]))
      .filter((n) => n != null);
    if (!values.length) return { average: null, count: 0 };
    const average = values.reduce((a, b) => a + b, 0) / values.length;
    return { average: Math.round(average * 10) / 10, count: values.length };
  });
}

export function populationByMonth(entries, months) {
  return byMonth(entries, months).map((list) => {
    const counts = Object.fromEntries(POPULATION_ORDER.map((p) => [p, 0]));
    for (const r of list) {
      const match = POPULATION_ORDER.find(
        (p) => p.toLowerCase() === lower(r.Population),
      );
      if (match) counts[match] += 1;
    }
    return counts;
  });
}

// Something was written, whether a list of choices or a typed answer.
const hasAny = (v) => (Array.isArray(v) ? v.length > 0 : clean(v) !== "");

// How many checks included a treatment, and how many included feeding.
export function treatmentFeedingByMonth(entries, months) {
  return byMonth(entries, months).map((list) => ({
    treatment: list.filter(
      (r) => hasAny(r.Treatments) || hasAny(r["Other Treatment"]),
    ).length,
    feeding: list.filter((r) => hasAny(r.Feeding) || hasAny(r["Other Feed"]))
      .length,
  }));
}

// Kilograms of honey taken each month.
export function honeyByMonth(entries, months) {
  return byMonth(entries, months).map((list) => {
    const total = list.reduce(
      (sum, r) => sum + (toNumber(r["Honey (kg)"]) ?? 0),
      0,
    );
    return Math.round(total * 100) / 100;
  });
}

// Each mite result, oldest first, marked when it is at or over the treatment line.
export function mitePoints(entries) {
  return entries
    .map((r) => ({
      value: toNumber(r["Mites per 100 Bees"]),
      date: clean(r.Date),
      site: clean(r["Yard #"]),
      hive: clean(r["Hive ID"]),
      id: r.id ?? 0,
    }))
    .filter((p) => p.value != null)
    .sort((a, b) => a.date.localeCompare(b.date) || a.id - b.id)
    .map((p) => ({
      value: p.value,
      date: p.date,
      site: p.site,
      hive: p.hive,
      over: isAtOrAboveThreshold(p.value),
    }));
}
