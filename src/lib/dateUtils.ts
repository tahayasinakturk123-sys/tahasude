export const MONTH_NAMES_TR = [
  'Ocak',
  'Şubat',
  'Mart',
  'Nisan',
  'Mayıs',
  'Haziran',
  'Temmuz',
  'Ağustos',
  'Eylül',
  'Ekim',
  'Kasım',
  'Aralık',
] as const;

export const WEEKDAYS_SHORT_TR = ['Pzt', 'Sal', 'Çar', 'Per', 'Cum', 'Cmt', 'Paz'] as const;

export function isLeapYear(year: number): boolean {
  return (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0;
}

export function getDaysInMonth(year: number, monthIndex0: number): number {
  return new Date(year, monthIndex0 + 1, 0).getDate();
}

export function getTotalDaysInYear(year: number): number {
  return isLeapYear(year) ? 366 : 365;
}

export function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function toIsoDate(year: number, monthIndex0: number, day: number): string {
  return `${year}-${pad2(monthIndex0 + 1)}-${pad2(day)}`;
}

export function getTodayIso(): string {
  const now = new Date();
  return toIsoDate(now.getFullYear(), now.getMonth(), now.getDate());
}

export function parseIsoDate(iso: string): Date {
  const datePart = iso.slice(0, 10);
  const [y, m, d] = datePart.split('-').map(Number);
  if (iso.includes('T')) {
    const timePart = iso.split('T')[1] || '00:00';
    const [hh, mm, ss] = timePart.split(':').map(Number);
    return new Date(y || 2026, (m || 1) - 1, d || 1, hh || 0, mm || 0, ss || 0);
  }
  return new Date(y || 2027, (m || 1) - 1, d || 1);
}

export function getYearFromIso(iso: string): number {
  return Number(iso.slice(0, 4)) || 2027;
}

export function getMonthIndexFromIso(iso: string): number {
  return (Number(iso.slice(5, 7)) || 1) - 1;
}

export function addDaysIso(iso: string, delta: number): string {
  const dt = parseIsoDate(iso);
  dt.setDate(dt.getDate() + delta);
  return toIsoDate(dt.getFullYear(), dt.getMonth(), dt.getDate());
}

export function getDaysInYear(year: number): string[] {
  const days: string[] = [];
  for (let m = 0; m < 12; m += 1) {
    const count = getDaysInMonth(year, m);
    for (let d = 1; d <= count; d += 1) {
      days.push(toIsoDate(year, m, d));
    }
  }
  return days;
}

export interface MonthCalendarInfo {
  monthIndex: number;
  name: string;
  leadingEmpty: number; // Monday-first offset (0..6)
  days: string[];
}

export function getYearMonths(year: number): MonthCalendarInfo[] {
  return MONTH_NAMES_TR.map((name, monthIndex) => {
    const count = getDaysInMonth(year, monthIndex);
    const firstDayJs = new Date(year, monthIndex, 1).getDay(); // 0=Sun..6=Sat
    const leadingEmpty = (firstDayJs + 6) % 7; // convert to Mon=0..Sun=6
    const days: string[] = [];
    for (let d = 1; d <= count; d += 1) {
      days.push(toIsoDate(year, monthIndex, d));
    }
    return { monthIndex, name, leadingEmpty, days };
  });
}

export function formatTurkishDate(iso: string, withWeekday = true): string {
  const dt = parseIsoDate(iso);
  return new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
    ...(withWeekday ? { weekday: 'long' } : {}),
  }).format(dt);
}

export function formatShortDate(iso: string): string {
  const dt = parseIsoDate(iso);
  return new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
  }).format(dt);
}

export function formatMonthYear(year: number, monthIndex0: number): string {
  return `${MONTH_NAMES_TR[monthIndex0]} ${year}`;
}

export function formatTurkishDateTime(iso: string): string {
  const dt = parseIsoDate(iso);
  const dateStr = new Intl.DateTimeFormat('tr-TR', {
    day: 'numeric',
    month: 'long',
    year: 'numeric',
  }).format(dt);
  if (!iso.includes('T')) return dateStr;
  const hh = pad2(dt.getHours());
  const mm = pad2(dt.getMinutes());
  return `${dateStr}, ${hh}:${mm}`;
}

export function computeTimeTogether(startIso: string): {
  years: number;
  months: number;
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  totalDays: number;
  isFuture: boolean;
} {
  const start = parseIsoDate(startIso);
  const now = new Date();
  const diffMs = now.getTime() - start.getTime();

  if (diffMs < 0) {
    const abs = Math.abs(diffMs);
    const totalDays = Math.floor(abs / 86400000);
    const hours = Math.floor((abs % 86400000) / 3600000);
    const minutes = Math.floor((abs % 3600000) / 60000);
    const seconds = Math.floor((abs % 60000) / 1000);
    return { years: 0, months: 0, days: totalDays, hours, minutes, seconds, totalDays, isFuture: true };
  }

  const totalDays = Math.floor(diffMs / 86400000);
  const hours = Math.floor((diffMs % 86400000) / 3600000);
  const minutes = Math.floor((diffMs % 3600000) / 60000);
  const seconds = Math.floor((diffMs % 60000) / 1000);

  let years = now.getFullYear() - start.getFullYear();
  let months = now.getMonth() - start.getMonth();
  let days = now.getDate() - start.getDate();

  // If current time-of-day hasn't reached start time-of-day yet, borrow 1 day
  const nowMinutesOfDay = now.getHours() * 3600 + now.getMinutes() * 60 + now.getSeconds();
  const startMinutesOfDay = start.getHours() * 3600 + start.getMinutes() * 60 + start.getSeconds();
  if (nowMinutesOfDay < startMinutesOfDay) {
    days -= 1;
  }

  if (days < 0) {
    months -= 1;
    const prevMonthEnd = new Date(now.getFullYear(), now.getMonth(), 0).getDate();
    days += prevMonthEnd;
  }
  if (months < 0) {
    years -= 1;
    months += 12;
  }

  return {
    years: Math.max(0, years),
    months: Math.max(0, months),
    days: Math.max(0, days),
    hours,
    minutes,
    seconds,
    totalDays,
    isFuture: false,
  };
}

export function computeCountdown(targetIso: string): {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isPast: boolean;
  totalMs: number;
} {
  const target = targetIso.includes('T') ? new Date(targetIso) : parseIsoDate(targetIso);
  const diff = target.getTime() - Date.now();
  const isPast = diff <= 0;
  const abs = Math.abs(diff);

  const days = Math.floor(abs / 86400000);
  const hours = Math.floor((abs % 86400000) / 3600000);
  const minutes = Math.floor((abs % 3600000) / 60000);
  const seconds = Math.floor((abs % 60000) / 1000);

  return { days, hours, minutes, seconds, isPast, totalMs: diff };
}

export function daysUntilDate(iso: string): number {
  const today = parseIsoDate(getTodayIso());
  const target = parseIsoDate(iso);
  return Math.ceil((target.getTime() - today.getTime()) / 86400000);
}

const VOWELS = 'aeıioöuüAEIİOÖUÜ';

function lastVowel(word: string): string {
  for (let i = word.length - 1; i >= 0; i -= 1) {
    if (VOWELS.includes(word[i])) return word[i].toLocaleLowerCase('tr-TR');
  }
  return 'a';
}

function endsWithVowel(word: string): boolean {
  if (!word) return false;
  return VOWELS.includes(word[word.length - 1]);
}

/** Turkish possessive suffix: Taha -> Taha'nın, Asude -> Asude'nin, Mert -> Mert'in */
export function trPossessive(name: string): string {
  const clean = name.trim() || 'Partner';
  const v = lastVowel(clean);
  const buf = endsWithVowel(clean) ? 'n' : '';
  const suffix =
    v === 'a' || v === 'ı'
      ? `${buf}ın`
      : v === 'e' || v === 'i'
        ? `${buf}in`
        : v === 'o' || v === 'u'
          ? `${buf}un`
          : `${buf}ün`;
  return `${clean}'${suffix}`;
}

/** Turkish dative suffix: Taha -> Taha'ya, Asude -> Asude'ye, Mert -> Mert'e */
export function trDative(name: string): string {
  const clean = name.trim() || 'Sevgilim';
  const v = lastVowel(clean);
  const buf = endsWithVowel(clean) ? 'y' : '';
  const suffix = v === 'a' || v === 'ı' || v === 'o' || v === 'u' ? `${buf}a` : `${buf}e`;
  return `${clean}'${suffix}`;
}

export function formatRelativeTurkish(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  if (!Number.isFinite(diff) || diff < 45_000) return 'az önce';
  if (diff < 3_600_000) return `${Math.max(1, Math.floor(diff / 60_000))} dakika önce`;
  if (diff < 86_400_000) return `${Math.floor(diff / 3_600_000)} saat önce`;
  if (diff < 172_800_000) return 'dün';
  return formatShortDate(iso);
}
