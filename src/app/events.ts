import type { Event } from "@/types";

export function todayInAthens() {
  return new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/Athens" }).format(
    new Date(),
  );
}
export function shift(day: string, n: number) {
  const d = new Date(day + "T12:00Z");
  d.setUTCDate(d.getUTCDate() + n);
  return d.toISOString().slice(0, 10);
}
export const start = (e: Event) =>
  (e.start_date || e.end_date || "").slice(0, 10);
export function end(e: Event) {
  const last = e.end_date?.slice(0, 10);
  return last && last > start(e) ? last : start(e);
}
export function overnight(e: Event) {
  return (
    !!e.start_date &&
    !!e.end_date &&
    end(e) === shift(start(e), 1) &&
    e.end_date.slice(11, 16) < "08:00" &&
    e.start_date.slice(11, 16) >= "16:00"
  );
}
export const normalize = (s: string) =>
  s.toLowerCase().normalize("NFD").replace(/\p{M}/gu, "").replaceAll("ς", "σ");
export async function fetchEvents(
  day: string,
  archive: boolean,
  ids: number[] | null,
  signal: AbortSignal,
) {
  const url = new URL(
    "/rest/v1/music_events",
    process.env.NEXT_PUBLIC_SUPABASE_URL,
  );
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY ?? "";
  if (!key) throw Error("Missing publishable key");
  const p = url.searchParams;
  if (ids) {
    if (!ids.length) return [];
    p.set("id", "in.(" + ids.join(",") + ")");
  } else
    p.set(
      "or",
      archive
        ? `(and(start_date.lt.${day},end_date.lt.${day}),and(start_date.lt.${day},end_date.is.null),and(start_date.is.null,end_date.lt.${day}))`
        : `(start_date.gte.${day},end_date.gte.${day})`,
    );
  p.set("order", "id.asc");
  p.set("limit", "500");
  async function batch(offset: number) {
    const query = new URL(url);
    query.searchParams.set("offset", String(offset));
    const res = await fetch(query, {
      signal,
      headers: { apikey: key, Prefer: "count=exact" },
    });
    const count = res.headers.get("content-range")?.split("/")[1];
    if (!res.ok || !count || !/^\d+$/.test(count))
      throw Error("Events unavailable");
    return { events: (await res.json()) as Event[], count: Number(count) };
  }
  const first = await batch(0);
  const rows = first.events;
  for (let offset = 500; offset < first.count; offset += 2000) {
    const pages = await Promise.all(
      [0, 500, 1000, 1500]
        .filter((n) => offset + n < first.count)
        .map((n) => batch(offset + n)),
    );
    for (const page of pages) rows.push(...page.events);
  }
  return [...new Map(rows.map((e) => [e.id, e])).values()].filter((e) =>
    start(e),
  );
}
