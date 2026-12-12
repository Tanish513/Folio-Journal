import { getTodayIso, parseIsoDate } from './analytics';

export interface MonthGridCell {
  iso: string;
  dayNumber: number;
  inCurrentMonth: boolean;
  isToday: boolean;
  isFuture: boolean;
}

export interface MonthGrid {
  year: number;
  monthIndex: number; // 0..11
  monthLabel: string;
  cells: MonthGridCell[];
}

export function getYearMonthFromIso(iso: string): { year: number; monthIndex: number } {
  const dt = parseIsoDate(iso);
  return {
    year: dt.getFullYear(),
    monthIndex: dt.getMonth(),
  };
}

export function shiftMonth(
  year: number,
  monthIndex: number,
  deltaMonths: number
): { year: number; monthIndex: number } {
  const dt = new Date(year, monthIndex + deltaMonths, 1, 12, 0, 0, 0);
  return {
    year: dt.getFullYear(),
    monthIndex: dt.getMonth(),
  };
}

export function isMonthAtOrAfter(
  year: number,
  monthIndex: number,
  limitIso: string
): boolean {
  const limit = getYearMonthFromIso(limitIso);
  if (year > limit.year) return true;
  if (year === limit.year && monthIndex >= limit.monthIndex) return true;
  return false;
}

export function buildMonthGrid(
  year: number,
  monthIndex: number,
  todayIso: string
): MonthGrid {
  const firstOfMonth = new Date(year, monthIndex, 1, 12, 0, 0, 0);
  const startWeekday = firstOfMonth.getDay(); // 0 = Sun
  const daysInMonth = new Date(year, monthIndex + 1, 0, 12, 0, 0, 0).getDate();

  // Compute complete weeks (35 or 42 cells) so the grid stays balanced
  const totalSlots = startWeekday + daysInMonth;
  const cellCount = Math.ceil(totalSlots / 7) * 7;

  const cells: MonthGridCell[] = [];
  for (let i = 0; i < cellCount; i++) {
    const dt = new Date(year, monthIndex, 1 - startWeekday + i, 12, 0, 0, 0);
    const iso = getTodayIso(dt);
    cells.push({
      iso,
      dayNumber: dt.getDate(),
      inCurrentMonth: dt.getMonth() === monthIndex && dt.getFullYear() === year,
      isToday: iso === todayIso,
      isFuture: iso > todayIso,
    });
  }

  const monthLabel = new Intl.DateTimeFormat('en-US', {
    month: 'long',
    year: 'numeric',
  }).format(firstOfMonth);

  return {
    year,
    monthIndex,
    monthLabel,
    cells,
  };
}
