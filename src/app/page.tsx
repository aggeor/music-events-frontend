"use client";
/* eslint-disable @next/next/no-img-element */
import { useState, useEffect, useRef, useMemo } from "react";
import {
  AudioLines,
  Heart,
  CalendarDays,
  Search,
  MapPin,
  Clock3,
  ArrowUpRight,
  X,
  LayoutGrid,
  List,
  ChevronDown,
  ArrowDown,
  Disc3,
} from "lucide-react";
import type { Event } from "@/types";
import {
  fetchEvents,
  todayInAthens,
  shift,
  start,
  end,
  overnight,
  normalize,
} from "./events";

const tabs = ["Discover", "Saved", "Past"] as const;
type Tab = (typeof tabs)[number];
const fmt = (day: string, opts: Intl.DateTimeFormatOptions) =>
  new Date(day + "T12:00Z").toLocaleDateString("en-GB", {
    ...opts,
    timeZone: "UTC",
  });
const date = (day: string) => fmt(day, { day: "numeric", month: "short" });
const time = (e: Event) => e.start_date?.slice(11, 16) || "Time TBA";
const range = (e: Event) => start(e) !== end(e) && !overnight(e);
const link = (s: string | null) =>
  s && /^https?:\/\//i.test(s) ? s : undefined;
function Art({ event: e }: { event: Event }) {
  const [failed, setFailed] = useState(false);
  const url = link(e.imageUrl);
  return (
    <div className={"art art" + (e.id % 5)}>
      {url && !failed && !url.includes("w=70&h=70") ? (
        <img loading="lazy" src={url} alt="" onError={() => setFailed(true)} />
      ) : (
        <Disc3 aria-hidden />
      )}
    </div>
  );
}
function Dates({ e }: { e: Event }) {
  return (
    <>
      {fmt(start(e), {
        weekday: "short",
        day: "numeric",
        month: "short",
        year: "numeric",
      })}
      {range(e)
        ? " – " +
          fmt(end(e), { day: "numeric", month: "short", year: "numeric" })
        : ""}{" "}
      · {time(e)}
      {overnight(e) ? " – " + e.end_date?.slice(11, 16) + " (+1 day)" : ""}
    </>
  );
}
export default function Home() {
  const [tab, setTab] = useState<Tab>("Discover");
  const [saved, setSaved] = useState<number[]>([]);
  const [day, setDay] = useState("");
  const [filter, setFilter] = useState("All dates");
  const [query, setQuery] = useState("");
  const [list, setList] = useState(false);
  const [limit, setLimit] = useState(24);
  const [rows, setRows] = useState<Event[]>([]);
  const [status, setStatus] = useState("loading");
  const [retry, setRetry] = useState(0);
  const [detail, setDetail] = useState<Event[]>([]);
  const [index, setIndex] = useState(0);
  const dialog = useRef<HTMLDialogElement>(null);
  const cache = useRef(new Map<string, Event[]>());
  const [storageError, setStorageError] = useState(false);
  useEffect(() => {
    setDay(todayInAthens());
    try {
      const ids = JSON.parse(localStorage.getItem("maenox.saved") || "[]");
      if (Array.isArray(ids)) setSaved(ids.filter(Number.isInteger));
    } catch {
      setStorageError(true);
    }
    const timer = setInterval(() => setDay(todayInAthens()), 60000);
    return () => clearInterval(timer);
  }, []);
  const ids = tab === "Saved" ? saved : null;
  useEffect(() => {
    if (!day) return;
    const ctrl = new AbortController();
    const key = tab + day;
    const cached = !ids && cache.current.get(key);
    if (cached) {
      setRows(cached);
      setStatus("ready");
      return;
    }
    setStatus("loading");
    fetchEvents(day, tab === "Past", ids, ctrl.signal)
      .then((data) => {
        if (ctrl.signal.aborted) return;
        if (!ids) cache.current.set(key, data);
        setRows(data);
        setStatus("ready");
      })
      .catch(() => {
        if (!ctrl.signal.aborted) setStatus("error");
      });
    return () => ctrl.abort();
  }, [tab, day, ids, retry]);
  function save(id: number) {
    const next = saved.includes(id)
      ? saved.filter((i) => i !== id)
      : [...saved, id];
    setSaved(next);
    try {
      localStorage.setItem("maenox.saved", JSON.stringify(next));
    } catch {
      setStorageError(true);
    }
  }
  function choose(f: string) {
    setFilter(f || "All dates");
    setLimit(24);
  }
  function reset(next: Tab) {
    setTab(next);
    choose("All dates");
    setQuery("");
  }
  const groups = useMemo(() => {
    if (!day) return [];
    const weekday = new Date(day + "T12:00Z").getUTCDay() || 7;
    const dates: Record<string, string[]> = {
      Today: [day, day],
      Tomorrow: [shift(day, 1), shift(day, 1)],
      "This weekend": [
        shift(day, Math.max(0, 5 - weekday)),
        shift(day, 7 - weekday),
      ],
    };
    const [from, to] = dates[filter] || [filter, filter];
    const map = new Map<string, Event[]>();
    const search = normalize(query.trim()).split(/\s+/);
    for (const e of rows) {
      if (
        filter !== "All dates" &&
        (start(e) > to || (overnight(e) ? start(e) : end(e)) < from)
      )
        continue;
      const venue = e.location || "";
      const text = normalize([e.title, venue, e.sourceName].join(" "));
      if (!search.every((q) => text.includes(q))) continue;
      const k =
        venue && tab !== "Saved"
          ? normalize(e.title.trim() + "|" + venue.trim() + "|" + e.sourceName)
          : String(e.id);
      if (!map.has(k)) map.set(k, []);
      map.get(k)!.push(e);
    }
    const score = (e: Event) =>
      start(e) < day && tab !== "Past" ? day : start(e);
    const rangeRank = (e: Event) =>
      filter !== "All dates" && range(e) ? 1 : 0;
    const order = (a: Event, b: Event) =>
      rangeRank(a) - rangeRank(b) ||
      (tab === "Past" ? -1 : 1) *
        (a.start_date || start(a)).localeCompare(b.start_date || start(b));
    return [...map.values()]
      .map((g) => g.sort(order))
      .sort(([a], [b]) => {
        if (rangeRank(a) !== rangeRank(b)) return rangeRank(a) - rangeRank(b);
        if (tab === "Past") return end(b).localeCompare(end(a)) || order(a, b);
        if (tab === "Saved" && end(a) < day !== end(b) < day)
          return end(a) < day ? 1 : -1;
        const art = (e: Event) =>
          Number(!e.imageUrl || e.imageUrl.includes("w=70&h=70"));
        return (
          score(a).localeCompare(score(b)) ||
          Number(start(a) < day) - Number(start(b) < day) ||
          art(a) - art(b) ||
          order(a, b)
        );
      });
  }, [day, rows, tab, filter, query]);
  const selected = detail[index];
  const custom = /^\d/.test(filter);
  const filters =
    tab === "Discover"
      ? ["All dates", "Today", "Tomorrow", "This weekend"]
      : ["All dates"];
  return (
    <>
      <header>
        <div className="wrap bar">
          <button className="brand" onClick={() => reset("Discover")}>
            <AudioLines strokeWidth={3} />
            maenox
          </button>
          <nav>
            {tabs.map((t) => (
              <button key={t} aria-pressed={tab === t} onClick={() => reset(t)}>
                {t === "Saved" && <Heart size={16} />}
                {t}
                {t === "Saved" && saved.length > 0 && <b>{saved.length}</b>}
              </button>
            ))}
          </nav>
          <label className="search">
            <Search size={20} />
            <input
              aria-label="Search events"
              placeholder="Search artists, events, venues…"
              value={query}
              onChange={(e) => {
                setQuery(e.target.value);
                setLimit(24);
              }}
            />
            {query && (
              <button aria-label="Clear search" onClick={() => setQuery("")}>
                <X size={17} />
              </button>
            )}
          </label>
        </div>
      </header>
      <main className="wrap">
        {tab === "Discover" && !query && (
          <section className="hero">
            <div>
              <p>
                <span /> LIVE MUSIC IN GREECE
              </p>
              <h1>
                Find your
                <br />
                <em>next gig.</em>
              </h1>
            </div>
            <img src="/record.svg" alt="" />
          </section>
        )}
        <div className="heading">
          <h2>
            {query
              ? "Search results"
              : tab === "Discover"
                ? "Upcoming events"
                : tab === "Past"
                  ? "Past events"
                  : "Saved events"}
          </h2>
          {status === "ready" && (
            <span>{groups.length.toLocaleString("en-US")}</span>
          )}
          <div className="switch">
            <button
              aria-label="Grid view"
              aria-pressed={!list}
              onClick={() => setList(false)}
            >
              <LayoutGrid />
            </button>
            <button
              aria-label="List view"
              aria-pressed={list}
              onClick={() => setList(true)}
            >
              <List />
            </button>
          </div>
        </div>
        <div className="filters">
          {filters.map((f) => (
            <button
              key={f}
              aria-pressed={filter === f}
              onClick={() => choose(f)}
            >
              {f}
            </button>
          ))}
          <label className={custom ? "active" : ""}>
            <CalendarDays size={16} />
            {custom ? date(filter) + " " + filter.slice(0, 4) : "Pick date"}
            <input
              aria-label="Pick date"
              type="date"
              min={tab === "Discover" ? day : undefined}
              max={tab === "Past" && day ? shift(day, -1) : undefined}
              value={custom ? filter : ""}
              onClick={(e) => e.currentTarget.showPicker?.()}
              onChange={(e) => choose(e.target.value)}
            />
          </label>
        </div>
        {storageError && (
          <p>Browser storage unavailable. Saves only last for this visit.</p>
        )}
        {status === "loading" ? (
          <div className="cards" role="status" aria-label="Loading events">
            {[1, 2, 3, 4].map((i) => (
              <div key={i} className="skeleton" />
            ))}
          </div>
        ) : status === "error" ? (
          <div className="empty">
            Couldn’t load events.
            <button onClick={() => setRetry(retry + 1)}>Try again</button>
          </div>
        ) : !groups.length ? (
          <div className="empty">
            {tab === "Saved" && !saved.length
              ? "Tap a heart to save a show on this device."
              : "No events match your search or dates."}
            <button
              onClick={() =>
                reset(tab === "Saved" && !saved.length ? "Discover" : tab)
              }
            >
              {tab === "Saved" && !saved.length
                ? "Discover events"
                : "Clear filters"}
            </button>
          </div>
        ) : (
          <div className={list ? "cards rows" : "cards"}>
            {groups.slice(0, limit).map((g) => {
              const e = g[0],
                d = start(e),
                liked = saved.includes(e.id);
              return (
                <article key={e.id}>
                  <button
                    className="card"
                    onClick={() => {
                      setIndex(0);
                      setDetail(g);
                      dialog.current?.showModal();
                    }}
                  >
                    <Art event={e} />
                    <span className="badge">
                      {fmt(d, { day: "2-digit" })}
                      <small>{fmt(d, { month: "short" })}</small>
                    </span>
                    <div className="info">
                      <div className="meta">
                        {end(e) < day ? "Past · " : d < day ? "Ongoing · " : ""}
                        {range(e)
                          ? date(d) + " – " + date(end(e))
                          : fmt(d, { weekday: "short" })}
                        {d.slice(0, 4) !== day.slice(0, 4) || tab === "Past"
                          ? " " + d.slice(0, 4)
                          : ""}{" "}
                        <i /> {range(e) ? "Check dates" : time(e)}
                        {g.length > 1 && <strong>+{g.length - 1} more</strong>}
                      </div>
                      <h3>{e.title}</h3>
                      <p>
                        <MapPin size={15} />
                        <span>{e.location || "Venue TBA"}</span>
                      </p>
                    </div>
                  </button>
                  <button
                    className="heart"
                    aria-label={
                      (liked ? "Unsave " : "Save ") + e.title + " " + d
                    }
                    aria-pressed={liked}
                    onClick={() => save(e.id)}
                  >
                    <Heart size={19} fill={liked ? "currentColor" : "none"} />
                  </button>
                </article>
              );
            })}
          </div>
        )}
        {status === "ready" && groups.length > limit && (
          <button className="more" onClick={() => setLimit(limit + 24)}>
            Show more <ArrowDown size={17} />
          </button>
        )}
      </main>
      <dialog
        ref={dialog}
        aria-label="Event details"
        onClick={(e) => {
          if (e.target === dialog.current) dialog.current.close();
        }}
      >
        {selected && (
          <div className="panel">
            <Art key={selected.id} event={selected} />
            <button
              className="close"
              aria-label="Close"
              onClick={() => dialog.current?.close()}
            >
              <X />
            </button>
            <div className="details">
              <h2>{selected.title}</h2>
              {detail.length > 1 && (
                <label className="select">
                  Choose performance <ChevronDown size={16} />
                  <select
                    aria-label="Choose performance"
                    value={index}
                    onChange={(e) => setIndex(+e.target.value)}
                  >
                    {detail.map((e, i) => (
                      <option key={e.id} value={i}>
                        {date(start(e))} {start(e).slice(0, 4)} · {time(e)}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <p>
                <Clock3 />
                <span>
                  <Dates e={selected} />
                </span>
              </p>
              <p>
                <MapPin />
                {selected.location || "Venue TBA"}
              </p>
              <small>
                Greece local time · {selected.sourceName}
                {range(selected) &&
                  " · Check the listing for individual show dates."}
              </small>
              <footer>
                <a
                  href={link(selected.detailsUrl) || link(selected.sourceUrl)}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {link(selected.detailsUrl) ? "View event" : "Visit source"}
                  <ArrowUpRight size={19} />
                </a>
                <button
                  aria-pressed={saved.includes(selected.id)}
                  onClick={() => save(selected.id)}
                >
                  <Heart
                    size={18}
                    fill={saved.includes(selected.id) ? "currentColor" : "none"}
                  />
                  {saved.includes(selected.id) ? "Saved" : "Save"}
                </button>
              </footer>
            </div>
          </div>
        )}
      </dialog>
    </>
  );
}
