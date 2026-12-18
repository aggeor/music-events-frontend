"use client";

import { useEffect, useState, useRef } from "react";
import { DarkModeToggle } from "@/app/components/DarkModeToggle";
import EventList from "@/app/components/EventList";
import Tabs from "@/app/components/Tabs";
import { athensNow, page, Tab } from "./events";

export default function Home() {
  const [activeTab, setActiveTab] = useState<Tab>("upcoming");
  type Result = Awaited<ReturnType<typeof page>> & { offset: number };
  const [pages, setPages] = useState<Partial<Record<Tab, Result>>>({});
  const [request, setRequest] = useState<{tab: Tab; offset: number} | null>(null);
  const [error, setError] = useState(false);
  const [retry, setRetry] = useState(0);
  const [now] = useState(athensNow);
  const sentinel = useRef<HTMLButtonElement>(null);
  const current = pages[activeTab];

  useEffect(() => {
    const controller = new AbortController();
    const tabs: Tab[] = request ? [request.tab] : ["upcoming", "past"];
    const offset = request?.offset ?? 0;
    Promise.all(tabs.map(async tab => ({
      tab, ...await page(tab, now, offset, controller.signal),
    }))).then(results => {
      if (controller.signal.aborted) return;
      setPages(old => {
        const next = { ...old };
        for (const { tab, rows, total } of results) {
          const merged = [...(old[tab]?.rows ?? []), ...rows];
          next[tab] = {
            rows: Array.from(new Map(merged.map(row => [row.id, row])).values()),
            total, offset: rows.length ? offset + rows.length : total,
          };
        }
        return next;
      });
    }).catch(() => { if (!controller.signal.aborted) setError(true); });
    return () => controller.abort();
  }, [request, now, retry]);

  const busy = request && pages[request.tab]?.offset === request.offset;
  const more = current && current.offset < current.total;
  useEffect(() => {
    if (!sentinel.current || !current || busy || error || !more) return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.isIntersecting) {
        observer.disconnect();
        setRequest({ tab: activeTab, offset: current.offset });
      }
    });
    observer.observe(sentinel.current);
    return () => observer.disconnect();
  }, [activeTab, current, busy, error, more]);

  function formatEventDate(start: string | null, end: string | null) {
    if (!start && !end) return "Date unavailable";
    const startDate = new Date(start || end!);
    const endDate = new Date(end || start!);

    const options: Intl.DateTimeFormatOptions = {
      weekday: "short",
      year: "numeric",
      month: "short",
      day: "numeric",
    };

    if (!start || !end || start === end) {
      return startDate.toLocaleDateString(undefined, options);
    } else {
      return `${startDate.toLocaleDateString(undefined, options)} – ${endDate.toLocaleDateString(undefined, options)}`;
    }
  }

  return (
    <main className="p-8 max-w-4xl mx-auto relative">
      <div className="absolute top-4 right-4">
        <DarkModeToggle />
      </div>

      <h1 className="text-3xl font-bold mb-6 text-gray-800 dark:text-gray-100">
        🎵🎷 Music Events in Greece
      </h1>
      {pages.upcoming && pages.past && (
        <Tabs activeTab={activeTab} totalUpcomingEvents={pages.upcoming.total}
          totalPastEvents={pages.past.total} setActiveTab={setActiveTab} />
      )}
      {current && <EventList events={current.rows} formatEventDate={formatEventDate} />}
      {error ? (
        <button onClick={() => { setError(false); setRetry(n => n + 1); }}>
          Could not load events. Retry
        </button>
      ) : !current || busy ? <p>Loading events…</p> : more && (
        <button ref={sentinel} onClick={() => setRequest({ tab: activeTab, offset: current.offset })}>
          Load more
        </button>
      )}
    </main>
  );
}
