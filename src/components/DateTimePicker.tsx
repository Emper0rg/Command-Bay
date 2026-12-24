import React, { useMemo, useState } from 'react';
import { Calendar, ChevronLeft, ChevronRight, Clock, X } from 'lucide-react';

interface DateTimePickerProps {
  value: string | null;
  onChange: (nextIso: string | null) => void;
  includeTime?: boolean;
  placeholder?: string;
}

const WEEKDAYS = ['M', 'T', 'W', 'T', 'F', 'S', 'S'];
const QUICK_TIMES: { label: string; hour24: number; minute: number }[] = [
  { label: '09:00 AM', hour24: 9, minute: 0 },
  { label: '01:00 PM', hour24: 13, minute: 0 },
  { label: '06:30 PM', hour24: 18, minute: 30 },
  { label: '09:00 PM', hour24: 21, minute: 0 },
];

function parseValue(val: string | null): Date | null {
  if (!val) return null;
  const parsed = new Date(val);
  return Number.isNaN(parsed.getTime()) ? null : parsed;
}

function sameDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

export const DateTimePicker: React.FC<DateTimePickerProps> = ({
  value,
  onChange,
  includeTime = true,
  placeholder,
}) => {
  const selected = useMemo(() => parseValue(value), [value]);
  const [open, setOpen] = useState(false);

  const initialCursor = selected ?? new Date();
  const [viewYear, setViewYear] = useState(initialCursor.getFullYear());
  const [viewMonth, setViewMonth] = useState(initialCursor.getMonth());

  React.useEffect(() => {
    if (selected) {
      setViewYear(selected.getFullYear());
      setViewMonth(selected.getMonth());
    }
  }, [selected]);

  const activeHour24 = selected ? selected.getHours() : 18;
  const activeMinute = selected ? selected.getMinutes() : 30;
  const isPm = activeHour24 >= 12;
  const displayHour12 = activeHour24 % 12 === 0 ? 12 : activeHour24 % 12;

  const commitDate = (year: number, month: number, day: number, hour24: number, minute: number) => {
    const next = includeTime
      ? new Date(year, month, day, hour24, minute, 0, 0)
      : new Date(year, month, day, 23, 59, 0, 0);
    onChange(next.toISOString());
  };

  const handleSelectDay = (day: number) => {
    const h = selected ? selected.getHours() : 18;
    const m = selected ? selected.getMinutes() : 30;
    commitDate(viewYear, viewMonth, day, h, m);
  };

  const handleTimeChange = (hour24: number, minute: number) => {
    const base = selected ?? new Date();
    commitDate(base.getFullYear(), base.getMonth(), base.getDate(), hour24, minute);
  };

  const applyPresetDay = (offsetDays: number) => {
    const d = new Date();
    d.setDate(d.getDate() + offsetDays);
    const h = selected ? selected.getHours() : 18;
    const m = selected ? selected.getMinutes() : 30;
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
    commitDate(d.getFullYear(), d.getMonth(), d.getDate(), h, m);
  };

  const shiftMonth = (delta: number) => {
    const d = new Date(viewYear, viewMonth + delta, 1);
    setViewYear(d.getFullYear());
    setViewMonth(d.getMonth());
  };

  const calendarCells = useMemo(() => {
    const first = new Date(viewYear, viewMonth, 1);
    const startOffset = (first.getDay() + 6) % 7; // Monday = 0
    const daysInMonth = new Date(viewYear, viewMonth + 1, 0).getDate();
    const cells: (number | null)[] = Array(startOffset).fill(null);
    for (let d = 1; d <= daysInMonth; d++) cells.push(d);
    return cells;
  }, [viewYear, viewMonth]);

  const monthTitle = new Date(viewYear, viewMonth, 1).toLocaleDateString([], {
    month: 'long',
    year: 'numeric',
  });

  const formattedLabel = useMemo(() => {
    if (!selected) return placeholder ?? (includeTime ? 'Pick date & time' : 'Pick target date');
    const datePart = selected.toLocaleDateString([], {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    });
    if (!includeTime) return datePart;
    const timePart = selected.toLocaleTimeString([], {
      hour: '2-digit',
      minute: '2-digit',
    });
    return `${datePart} · ${timePart}`;
  }, [selected, includeTime, placeholder]);

  const today = new Date();

  return (
    <div className="space-y-2">
      {/* Trigger Row */}
      <div className="flex items-center gap-1.5">
        <button
          type="button"
          onClick={() => setOpen((v) => !v)}
          className={`flex-1 flex items-center justify-between gap-2 rounded-xl px-3 py-2 text-xs sm:text-sm border transition cursor-pointer ${
            open
              ? 'bg-[#162329]/80 border-[#DBEAE5]/60 text-[#DBEAE5]'
              : 'bg-[#010101]/70 border-[#8FA8AD]/30 text-[#DBEAE5] hover:border-[#8FA8AD]/60'
          }`}
        >
          <span className="flex items-center gap-2 truncate">
            <Calendar className="w-3.5 h-3.5 text-[#5EA3B5] shrink-0" />
            <span className={selected ? 'text-[#DBEAE5]' : 'text-[#8FA8AD]/70'}>
              {formattedLabel}
            </span>
          </span>
          {includeTime && <Clock className="w-3.5 h-3.5 text-[#8FA8AD] shrink-0" />}
        </button>
        {selected && (
          <button
            type="button"
            onClick={() => onChange(null)}
            className="chrome-pill-idle p-2 rounded-xl text-[#8FA8AD] hover:text-[#FF3B3B] cursor-pointer"
            aria-label="Clear date"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        )}
      </div>

      {/* Expandable Calendar & Time Selector */}
      {open && (
        <div className="glass-card-subtle p-3.5 space-y-3 border border-[#8FA8AD]/30">
          {/* Quick Presets */}
          <div className="flex flex-wrap gap-1.5">
            <button
              type="button"
              onClick={() => applyPresetDay(0)}
              className="chrome-pill-idle px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer"
            >
              Today
            </button>
            <button
              type="button"
              onClick={() => applyPresetDay(1)}
              className="chrome-pill-idle px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer"
            >
              Tomorrow
            </button>
            <button
              type="button"
              onClick={() => applyPresetDay(7)}
              className="chrome-pill-idle px-2.5 py-1 rounded-full text-[11px] font-bold cursor-pointer"
            >
              +7 Days
            </button>
            <button
              type="button"
              onClick={() => setOpen(false)}
              className="ml-auto chrome-pill-active px-3 py-1 rounded-full text-[11px] font-bold cursor-pointer"
            >
              Done
            </button>
          </div>

          {/* Calendar Month Header */}
          <div className="flex items-center justify-between">
            <button
              type="button"
              onClick={() => shiftMonth(-1)}
              className="chrome-pill-idle p-1.5 rounded-full cursor-pointer"
              aria-label="Previous month"
            >
              <ChevronLeft className="w-3.5 h-3.5" />
            </button>
            <span className="font-doto text-xs text-[#DBEAE5]">{monthTitle}</span>
            <button
              type="button"
              onClick={() => shiftMonth(1)}
              className="chrome-pill-idle p-1.5 rounded-full cursor-pointer"
              aria-label="Next month"
            >
              <ChevronRight className="w-3.5 h-3.5" />
            </button>
          </div>

          {/* Weekday Labels + Days Grid */}
          <div className="grid grid-cols-7 gap-1 text-center">
            {WEEKDAYS.map((w, i) => (
              <div key={i} className="font-doto text-[10px] text-[#8FA8AD] py-1">
                {w}
              </div>
            ))}
            {calendarCells.map((day, idx) => {
              if (!day) return <div key={`empty-${idx}`} />;
              const cellDate = new Date(viewYear, viewMonth, day);
              const isSelected = selected ? sameDay(cellDate, selected) : false;
              const isToday = sameDay(cellDate, today);

              return (
                <button
                  key={day}
                  type="button"
                  onClick={() => handleSelectDay(day)}
                  className={`h-8 rounded-full text-xs font-semibold transition cursor-pointer ${
                    isSelected
                      ? 'chrome-pill-active'
                      : isToday
                        ? 'border border-[#5EA3B5] text-[#DBEAE5] bg-[#3D616D]/30'
                        : 'text-[#DBEAE5]/90 hover:bg-[#3D616D]/35'
                  }`}
                >
                  {day}
                </button>
              );
            })}
          </div>

          {/* Time Controls */}
          {includeTime && (
            <div className="pt-2.5 border-t border-[#8FA8AD]/20 space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-doto text-[10px] text-[#8FA8AD]">TIME</span>
                <div className="flex items-center gap-1.5">
                  <select
                    aria-label="Hour"
                    value={displayHour12}
                    onChange={(e) => {
                      const h12 = Number(e.target.value);
                      const h24 = isPm ? (h12 === 12 ? 12 : h12 + 12) : h12 === 12 ? 0 : h12;
                      handleTimeChange(h24, activeMinute);
                    }}
                    className="rounded-lg bg-[#0b1316] border border-[#8FA8AD]/35 px-2 py-1 text-xs text-[#DBEAE5] cursor-pointer"
                  >
                    {[12, 1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11].map((h) => (
                      <option key={h} value={h}>
                        {String(h).padStart(2, '0')}
                      </option>
                    ))}
                  </select>
                  <span className="text-xs text-[#8FA8AD]">:</span>
                  <select
                    aria-label="Minute"
                    value={Math.floor(activeMinute / 5) * 5}
                    onChange={(e) => handleTimeChange(activeHour24, Number(e.target.value))}
                    className="rounded-lg bg-[#0b1316] border border-[#8FA8AD]/35 px-2 py-1 text-xs text-[#DBEAE5] cursor-pointer"
                  >
                    {[0, 5, 10, 15, 20, 25, 30, 35, 40, 45, 50, 55].map((m) => (
                      <option key={m} value={m}>
                        {String(m).padStart(2, '0')}
                      </option>
                    ))}
                  </select>
                  <div className="flex rounded-lg overflow-hidden border border-[#8FA8AD]/35">
                    {(['AM', 'PM'] as const).map((period) => {
                      const active = period === 'PM' ? isPm : !isPm;
                      return (
                        <button
                          key={period}
                          type="button"
                          onClick={() => {
                            const h24 =
                              period === 'PM'
                                ? activeHour24 < 12
                                  ? activeHour24 + 12
                                  : activeHour24
                                : activeHour24 >= 12
                                  ? activeHour24 - 12
                                  : activeHour24;
                            handleTimeChange(h24, activeMinute);
                          }}
                          className={`px-2 py-1 text-[11px] font-bold cursor-pointer ${
                            active
                              ? 'bg-[#DBEAE5] text-[#010101]'
                              : 'bg-[#0b1316] text-[#8FA8AD]'
                          }`}
                        >
                          {period}
                        </button>
                      );
                    })}
                  </div>
                </div>
              </div>

              <div className="flex flex-wrap gap-1.5">
                {QUICK_TIMES.map((qt) => (
                  <button
                    key={qt.label}
                    type="button"
                    onClick={() => handleTimeChange(qt.hour24, qt.minute)}
                    className="chrome-pill-idle px-2.5 py-1 rounded-full text-[11px] font-semibold cursor-pointer"
                  >
                    {qt.label}
                  </button>
                ))}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
