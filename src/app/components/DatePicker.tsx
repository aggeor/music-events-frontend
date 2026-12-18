import { useState } from "react";
import Sheet from "./Sheet";
import { CalendarDays, X } from "lucide-react";
import { DayPicker } from "react-day-picker";
import { format, parseISO, subDays } from "date-fns";

type Props = {
  day: string;
  value: string;
  tab: "Discover" | "Past" | "Saved";
  choose: (value: string) => void;
};

export default function DatePicker({ day, value, tab, choose }: Props) {
  const [open, setOpen] = useState(false);
  const today = day ? parseISO(day) : new Date();
  const selected = value ? parseISO(value) : undefined;
  const min = tab === "Discover" ? today : undefined;
  const max = tab === "Past" ? subDays(today, 1) : undefined;
  function pick(date?: Date) {
    choose(date ? format(date, "yyyy-MM-dd") : "All dates");
    setOpen(false);
  }
  return (
    <>
      <button
        aria-haspopup="dialog"
        aria-expanded={open}
        aria-pressed={!!selected}
        disabled={!day}
        onClick={() => setOpen(true)}
      >
        <CalendarDays size={16} />
        {selected ? format(selected, "d MMM yyyy") : "Pick date"}
      </button>
      <Sheet
        title="Pick a date"
        open={open}
        onOpenChange={setOpen}
        className="calendar"
      >
        <div className="calendar-inner">
          <div className="calendar-title">
            <CalendarDays size={19} />
            Pick a date
            <button aria-label="Close calendar" onClick={() => setOpen(false)}>
              <X size={19} />
            </button>
          </div>

          <DayPicker
            mode="single"
            required
            autoFocus
            weekStartsOn={1}
            today={today}
            defaultMonth={selected ?? max ?? today}
            selected={selected}
            onSelect={pick}
            startMonth={min}
            endMonth={max}
            disabled={min ? { before: min } : max ? { after: max } : undefined}
          />
          <div className="calendar-actions">
            <button onClick={() => pick()}>All dates</button>
            <button onClick={() => pick(max ?? today)}>
              {max ? "Yesterday" : "Today"}
            </button>
          </div>
        </div>
      </Sheet>
    </>
  );
}
