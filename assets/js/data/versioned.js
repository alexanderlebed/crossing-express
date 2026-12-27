// Versioned legal values. A series is a list of values with the date each takes effect:
//   [{ from: "2026-01-01", value: 1221, source: "smi", verified: "2026-12-27" }, ...]
// Yearly changes (minimum wage, fees, deadlines) are added as new entries — no code changes.

export const isoDay = (d) => {
  if (typeof d === "string" && /^\d{4}-\d{2}(-\d{2})?$/.test(d)) return d.length === 7 ? d + "-01" : d;
  const x = d instanceof Date ? d : new Date(d == null ? Date.now() : d);
  return (isNaN(x) ? new Date() : x).toISOString().slice(0, 10);
};

const sorted = (series) => [...series].sort((a, b) => a.from.localeCompare(b.from));

// The entry in force on `date` (the latest entry whose `from` is on or before it).
export function entryAt(series, date) {
  const day = isoDay(date);
  let cur = null;
  for (const e of sorted(series)) if (e.from <= day) cur = e;
  return cur || sorted(series)[0];
}

export const valueAt = (series, date) => entryAt(series, date).value;

// The next published entry taking effect after `date` and within `days` days, if any.
export function entryNext(series, date, days = 90) {
  const day = isoDay(date);
  const limit = isoDay(new Date(new Date(day).getTime() + days * 864e5));
  return sorted(series).find((e) => e.from > day && e.from <= limit) || null;
}

// The oldest "verified" date across series — the honest "last checked" for a route.
export function oldestVerified(seriesList) {
  const ds = seriesList.flat().map((e) => e.verified).filter(Boolean).sort();
  return ds[0] || null;
}
