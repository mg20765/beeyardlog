// How the log is shown: newest first, and narrowed by a search.

// Newest date first; the later-saved entry first when dates match; entries with
// no usable date last. Returns a new list.
export function sortNewestFirst(log) {
  return [...log].sort((a, b) => {
    const da = a.Date || "";
    const db = b.Date || "";
    if (da !== db) return da < db ? 1 : -1;
    return (b.id ?? 0) - (a.id ?? 0);
  });
}

const SEARCHED = ["Hive ID", "Yard #", "Initials", "Group", "Notes", "Date"];

// Entries whose Hive ID, yard, initials, group, notes or date contain the search, ignoring
// capitals and spaces around it. An empty search returns the whole log.
export function filterLog(log, query) {
  const q = String(query ?? "").trim().toLowerCase();
  if (!q) return log;
  return log.filter((r) =>
    SEARCHED.some((field) => String(r[field] ?? "").toLowerCase().includes(q)),
  );
}

// The heading for a log row: "Yard · Hive", so a hive called "Rosie" in the
// Orchard yard is not mistaken for a hive called "Orchard". Just the hive when
// there is no yard, and just one name when the yard and hive are the same.
export function entryTitle(r) {
  const yard = String(r["Yard #"] ?? "").trim();
  const hive = String(r["Hive ID"] ?? "").trim() || "Unnamed hive";
  if (!yard || yard.toLowerCase() === hive.toLowerCase()) return hive;
  return `${yard} · ${hive}`;
}
