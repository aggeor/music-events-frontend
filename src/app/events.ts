import type { Event } from "@/types";

export type Tab = "upcoming" | "past";

export function athensNow() {
  return new Intl.DateTimeFormat("sv-SE", {
    timeZone: "Europe/Athens", dateStyle: "short", timeStyle: "medium",
  }).format(new Date()).replace(" ", "T");
}

export async function page(tab: Tab, now: string, offset: number, signal: AbortSignal) {
  const key = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;
  if (!key) throw new Error("Missing publishable key");
  const url = new URL("/rest/v1/music_events", process.env.NEXT_PUBLIC_SUPABASE_URL);
  const upcoming = tab === "upcoming";
  url.searchParams.set("or", upcoming
    ? `(start_date.gte.${now},end_date.gte.${now})`
    : `(and(start_date.lt.${now},end_date.lt.${now}),and(start_date.lt.${now},end_date.is.null),and(start_date.is.null,end_date.lt.${now}))`);
  url.searchParams.set("order", `start_date.${upcoming ? "asc" : "desc"}.nullslast,id.asc`);
  url.searchParams.set("limit", "50");
  url.searchParams.set("offset", String(offset));
  const res = await fetch(url, { signal, headers: { apikey: key, Prefer: "count=exact" } });
  const count = res.headers.get("content-range")?.split("/")[1];
  if (!res.ok || !count || !/^\d+$/.test(count)) throw new Error("Events unavailable");
  return { rows: await res.json() as Event[], total: Number(count) };
}
