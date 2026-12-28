export interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isOverdue: boolean;
  diffMs: number;
}

export const ACTIVITY_DATE_TIME_FMT = new Intl.DateTimeFormat("es-ES", {
  weekday: "short",
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

const SHORT_DATE_TIME_FMT = new Intl.DateTimeFormat("es-ES", {
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

export function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

export function getCountdownParts(
  scheduledIso: string,
  nowMs: number
): CountdownParts {
  const targetMs = new Date(scheduledIso).getTime();
  const diffMs = targetMs - nowMs;
  const isOverdue = diffMs < 0;
  const absSec = Math.floor(Math.abs(diffMs) / 1000);
  const days = Math.floor(absSec / 86400);
  const hours = Math.floor((absSec % 86400) / 3600);
  const minutes = Math.floor((absSec % 3600) / 60);
  const seconds = absSec % 60;

  return { days, hours, minutes, seconds, isOverdue, diffMs };
}

export function formatCompactCountdown(parts: CountdownParts): string {
  const prefix = parts.isOverdue ? "Hace " : "";
  if (parts.days > 0) {
    return `${prefix}${parts.days}d ${pad2(parts.hours)}h ${pad2(parts.minutes)}m`;
  }
  return `${prefix}${pad2(parts.hours)}:${pad2(parts.minutes)}:${pad2(parts.seconds)}`;
}

export function getUrgencyProgress(parts: CountdownParts): number {
  if (parts.isOverdue) return 1;
  const twentyFourHoursMs = 24 * 60 * 60 * 1000;
  if (parts.diffMs >= twentyFourHoursMs) {
    return 0.14;
  }
  return Math.min(1, Math.max(0.14, 1 - parts.diffMs / twentyFourHoursMs));
}

export function formatScheduledAt(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return iso;
  return SHORT_DATE_TIME_FMT.format(date);
}

export function formatOverdueElapsed(iso: string, nowMs: number): string {
  const diffMin = Math.max(
    1,
    Math.floor((nowMs - new Date(iso).getTime()) / 60_000)
  );
  if (diffMin < 60) return `Hace ${diffMin}m`;
  const hours = Math.floor(diffMin / 60);
  const mins = diffMin % 60;
  if (hours < 24) return mins > 0 ? `Hace ${hours}h ${mins}m` : `Hace ${hours}h`;
  const days = Math.floor(hours / 24);
  const remHours = hours % 24;
  return remHours > 0 ? `Hace ${days}d ${remHours}h` : `Hace ${days}d`;
}
