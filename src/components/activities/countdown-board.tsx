"use client";

import { useEffect, useMemo, useState } from "react";
import { AnimatePresence, MotionConfig, motion } from "motion/react";
import {
  AlertTriangle,
  Clock,
  Flag,
  ListTodo,
  Lock,
  Plus,
  RotateCcw,
  Tag,
  Timer,
  User as UserIcon,
  Users,
} from "lucide-react";
import type {
  ActivityCategorySummary,
  ActivityItem,
  ActivityListSummary,
} from "@/stores/activities-store";
import type { ActivityPriorityValue } from "@/modules/activities/activities.schemas";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

type TimeWindowFilter = "ALL" | "TODAY" | "NEXT_24H" | "THIS_WEEK" | "OVERDUE";

const WINDOW_OPTIONS: { value: TimeWindowFilter; label: string }[] = [
  { value: "ALL", label: "Todas" },
  { value: "TODAY", label: "Hoy" },
  { value: "NEXT_24H", label: "Próximas 24h" },
  { value: "THIS_WEEK", label: "Esta semana" },
  { value: "OVERDUE", label: "Vencidas" },
];

const PRIORITY_BADGE: Record<
  ActivityPriorityValue,
  { label: string; className: string }
> = {
  HIGH: {
    label: "Alta",
    className: "border-destructive/35 bg-destructive/10 text-destructive",
  },
  MEDIUM: {
    label: "Media",
    className:
      "border-amber-600/35 bg-amber-500/12 text-amber-800 dark:text-amber-300",
  },
  LOW: {
    label: "Baja",
    className:
      "border-emerald-600/35 bg-emerald-600/10 text-emerald-700 dark:text-emerald-300",
  },
};

const DATE_TIME_FMT = new Intl.DateTimeFormat("es-ES", {
  weekday: "short",
  day: "2-digit",
  month: "short",
  hour: "2-digit",
  minute: "2-digit",
  hour12: false,
});

interface CountdownParts {
  days: number;
  hours: number;
  minutes: number;
  seconds: number;
  isOverdue: boolean;
  diffMs: number;
}

function getCountdownParts(scheduledIso: string, nowMs: number): CountdownParts {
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

function pad2(n: number): string {
  return String(n).padStart(2, "0");
}

function formatCompactCountdown(parts: CountdownParts): string {
  const prefix = parts.isOverdue ? "Hace " : "";
  if (parts.days > 0) {
    return `${prefix}${parts.days}d ${pad2(parts.hours)}h ${pad2(parts.minutes)}m`;
  }
  return `${prefix}${pad2(parts.hours)}:${pad2(parts.minutes)}:${pad2(parts.seconds)}`;
}

function getUrgencyProgress(parts: CountdownParts): number {
  if (parts.isOverdue) return 1;
  const twentyFourHoursMs = 24 * 60 * 60 * 1000;
  if (parts.diffMs >= twentyFourHoursMs) {
    return 0.14;
  }
  return Math.min(1, Math.max(0.14, 1 - parts.diffMs / twentyFourHoursMs));
}

function RollingDigitBox({
  value,
  label,
  urgent,
}: {
  value: string;
  label: string;
  urgent: boolean;
}) {
  return (
    <div className="flex flex-col items-center">
      <div
        className={`relative flex h-14 w-14 items-center justify-center overflow-hidden rounded-xl border text-2xl font-bold tracking-tight tabular-nums sm:h-16 sm:w-16 sm:text-3xl ${
          urgent
            ? "border-destructive/35 bg-destructive/10 text-destructive"
            : "border-border bg-background/85 text-foreground"
        }`}
      >
        <AnimatePresence mode="popLayout" initial={false}>
          <motion.span
            key={value}
            initial={{ y: -18, opacity: 0, filter: "blur(3px)" }}
            animate={{ y: 0, opacity: 1, filter: "blur(0px)" }}
            exit={{ y: 18, opacity: 0, filter: "blur(3px)" }}
            transition={{ type: "spring", stiffness: 420, damping: 28 }}
            className="inline-block"
          >
            {value}
          </motion.span>
        </AnimatePresence>
      </div>
      <span className="mt-1.5 text-[10px] font-medium uppercase tracking-wider text-muted-foreground">
        {label}
      </span>
    </div>
  );
}

function AnimatedCheckButton({
  isDone,
  disabled,
  label,
  onClick,
}: {
  isDone: boolean;
  disabled: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <motion.button
      type="button"
      disabled={disabled}
      onClick={onClick}
      aria-label={label}
      whileHover={{ scale: 1.08 }}
      whileTap={{ scale: 0.88 }}
      transition={{ type: "spring", stiffness: 500, damping: 25 }}
      className={`relative flex h-7 w-7 shrink-0 items-center justify-center rounded-lg border transition-colors ${
        isDone
          ? "border-primary bg-primary text-primary-foreground"
          : "border-input bg-background hover:border-primary"
      }`}
    >
      <svg
        viewBox="0 0 16 16"
        fill="none"
        className="h-4 w-4"
        aria-hidden="true"
      >
        <motion.path
          d="M3.5 8.5L6.5 11.5L12.5 4.5"
          stroke="currentColor"
          strokeWidth="2.2"
          strokeLinecap="round"
          strokeLinejoin="round"
          initial={false}
          animate={{
            pathLength: isDone ? 1 : 0,
            opacity: isDone ? 1 : 0,
          }}
          transition={{ duration: 0.25, ease: [0.16, 1, 0.3, 1] }}
        />
      </svg>
    </motion.button>
  );
}

interface CountdownBoardProps {
  items: ActivityItem[];
  lists: ActivityListSummary[];
  categories: ActivityCategorySummary[];
  categoryFilter: string | "ALL";
  onCategoryFilterChange: (categoryId: string | "ALL") => void;
  togglingId: string | null;
  canCreateActivity: boolean;
  onEditActivity: (item: ActivityItem) => void;
  onToggleDone: (item: ActivityItem) => Promise<void>;
  onCreateActivity: () => void;
}

export function CountdownBoard({
  items,
  lists,
  categories,
  categoryFilter,
  onCategoryFilterChange,
  togglingId,
  canCreateActivity,
  onEditActivity,
  onToggleDone,
  onCreateActivity,
}: CountdownBoardProps) {
  const [nowMs, setNowMs] = useState(() => Date.now());
  const [windowFilter, setWindowFilter] = useState<TimeWindowFilter>("ALL");
  const [listFilter, setListFilter] = useState<string>("ALL");
  const [visibilityFilter, setVisibilityFilter] = useState<
    "ALL" | "PRIVATE" | "HOUSEHOLD"
  >("ALL");
  const [includeDone, setIncludeDone] = useState(false);

  // Live 1-second timer, paused when tab is hidden
  useEffect(() => {
    let intervalId: number | null = null;

    const start = () => {
      if (intervalId !== null) return;
      setNowMs(Date.now());
      intervalId = window.setInterval(() => {
        setNowMs(Date.now());
      }, 1000);
    };

    const stop = () => {
      if (intervalId !== null) {
        window.clearInterval(intervalId);
        intervalId = null;
      }
    };

    const handleVisibility = () => {
      if (document.hidden) {
        stop();
      } else {
        start();
      }
    };

    start();
    document.addEventListener("visibilitychange", handleVisibility);
    return () => {
      stop();
      document.removeEventListener("visibilitychange", handleVisibility);
    };
  }, []);

  const listMap = useMemo(() => {
    const map = new Map<string, ActivityListSummary>();
    for (const list of lists) {
      map.set(list.id, list);
    }
    return map;
  }, [lists]);

  // Strictly chronological order (NO priority sorting!)
  const filteredItems = useMemo(() => {
    const startOfToday = new Date(nowMs);
    startOfToday.setHours(0, 0, 0, 0);
    const endOfToday = new Date(startOfToday);
    endOfToday.setDate(endOfToday.getDate() + 1);
    const next24hMs = nowMs + 24 * 60 * 60 * 1000;
    const nextWeekMs = nowMs + 7 * 24 * 60 * 60 * 1000;

    return items
      .filter((item) => {
        if (!includeDone && item.status === "DONE") return false;
        if (listFilter !== "ALL" && item.listId !== listFilter) return false;
        if (categoryFilter !== "ALL" && item.categoryId !== categoryFilter) {
          return false;
        }
        const itemVisibility =
          item.listVisibility ?? listMap.get(item.listId)?.visibility;
        if (
          visibilityFilter !== "ALL" &&
          itemVisibility !== visibilityFilter
        ) {
          return false;
        }

        const scheduledMs = new Date(item.scheduledAt).getTime();
        if (windowFilter === "OVERDUE") {
          return scheduledMs < nowMs && item.status !== "DONE";
        }
        if (windowFilter === "TODAY") {
          return (
            scheduledMs >= startOfToday.getTime() &&
            scheduledMs < endOfToday.getTime()
          );
        }
        if (windowFilter === "NEXT_24H") {
          return scheduledMs >= nowMs && scheduledMs <= next24hMs;
        }
        if (windowFilter === "THIS_WEEK") {
          return scheduledMs >= nowMs && scheduledMs <= nextWeekMs;
        }
        return true;
      })
      .sort(
        (a, b) =>
          new Date(a.scheduledAt).getTime() - new Date(b.scheduledAt).getTime()
      );
  }, [
    items,
    includeDone,
    listFilter,
    categoryFilter,
    visibilityFilter,
    windowFilter,
    nowMs,
    listMap,
  ]);

  // Featured hero: earliest active (non-done) upcoming item, else earliest active overdue item
  const heroItem = useMemo(() => {
    const active = filteredItems.filter((i) => i.status !== "DONE");
    if (active.length === 0) return null;
    const nextUpcoming = active.find(
      (i) => new Date(i.scheduledAt).getTime() >= nowMs
    );
    return nextUpcoming ?? active[0];
  }, [filteredItems, nowMs]);

  const queueItems = useMemo(() => {
    if (!heroItem) return filteredItems;
    return filteredItems.filter((i) => i.id !== heroItem.id);
  }, [filteredItems, heroItem]);

  const hasActiveFilters =
    windowFilter !== "ALL" ||
    listFilter !== "ALL" ||
    categoryFilter !== "ALL" ||
    visibilityFilter !== "ALL" ||
    includeDone;

  const overdueTotalCount = useMemo(
    () =>
      items.filter(
        (i) => i.status !== "DONE" && new Date(i.scheduledAt).getTime() < nowMs
      ).length,
    [items, nowMs]
  );

  const resetFilters = () => {
    setWindowFilter("ALL");
    setListFilter("ALL");
    onCategoryFilterChange("ALL");
    setVisibilityFilter("ALL");
    setIncludeDone(false);
  };

  const heroParts = heroItem
    ? getCountdownParts(heroItem.scheduledAt, nowMs)
    : null;
  const heroIsUrgent =
    heroParts !== null &&
    (heroParts.isOverdue || heroParts.diffMs < 2 * 60 * 60 * 1000);

  // Radial SVG ring calculations for hero seconds sweep
  const ringRadius = 46;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const secondsFraction = heroParts
    ? (60 - heroParts.seconds) / 60
    : 0;
  const ringOffset = ringCircumference * (1 - secondsFraction);

  return (
    <MotionConfig reducedMotion="user">
      <div className="space-y-5">
        {/* Interactive Filter Bar with explicit visual grouping */}
        <div className="space-y-3.5 rounded-xl border bg-card/70 p-3.5">
          {/* Group 1: Tiempo (segmented track) */}
          <div className="flex flex-col gap-2.5 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-col gap-1.5 sm:flex-row sm:items-center sm:gap-2.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground shrink-0">
                <Clock className="h-3.5 w-3.5" />
                Tiempo
              </span>
              <div className="flex flex-wrap items-center gap-1 rounded-lg border bg-muted/50 p-1">
                {WINDOW_OPTIONS.map((opt) => {
                  const active = windowFilter === opt.value;
                  const isOverdueOpt = opt.value === "OVERDUE";
                  return (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() => setWindowFilter(opt.value)}
                      className={`relative inline-flex items-center gap-1.5 rounded-md px-2.5 py-1.5 text-xs font-medium transition-colors ${
                        active
                          ? "text-primary-foreground"
                          : isOverdueOpt && overdueTotalCount > 0
                            ? "text-destructive hover:text-destructive"
                            : "text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      {active && (
                        <motion.span
                          layoutId="countdown-window-pill"
                          transition={{
                            type: "spring",
                            stiffness: 420,
                            damping: 32,
                          }}
                          className={`absolute inset-0 rounded-md shadow-xs ${
                            isOverdueOpt ? "bg-destructive" : "bg-primary"
                          }`}
                        />
                      )}
                      {isOverdueOpt && (
                        <AlertTriangle className="relative z-10 h-3.5 w-3.5" />
                      )}
                      <span className="relative z-10">{opt.label}</span>
                      {isOverdueOpt && overdueTotalCount > 0 && (
                        <span
                          className={`relative z-10 rounded-full px-1.5 py-0.5 text-[10px] font-semibold tabular-nums ${
                            active
                              ? "bg-white/20 text-white"
                              : "bg-destructive/15 text-destructive"
                          }`}
                        >
                          {overdueTotalCount}
                        </span>
                      )}
                    </button>
                  );
                })}
              </div>
            </div>

            {hasActiveFilters && (
              <Button
                type="button"
                variant="ghost"
                size="sm"
                onClick={resetFilters}
                className="h-8 self-start px-2.5 text-xs text-muted-foreground hover:text-foreground lg:self-auto"
              >
                <RotateCcw className="mr-1 h-3.5 w-3.5" />
                Limpiar filtros
              </Button>
            )}
          </div>

          {/* Group 2: Alcance (Lista, Visibilidad, Completadas) */}
          <div className="flex flex-col gap-1.5 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2.5">
            <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground shrink-0">
              <ListTodo className="h-3.5 w-3.5" />
              Alcance
            </span>
            <div className="flex flex-wrap items-center gap-2">
              <select
                aria-label="Filtrar por lista"
                value={listFilter}
                onChange={(e) => setListFilter(e.target.value)}
                className="h-8 rounded-md border border-input bg-background px-2.5 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="ALL">Todas las listas</option>
                {lists.map((list) => (
                  <option key={list.id} value={list.id}>
                    {list.name}
                  </option>
                ))}
              </select>

              <select
                aria-label="Filtrar por visibilidad"
                value={visibilityFilter}
                onChange={(e) =>
                  setVisibilityFilter(
                    e.target.value as "ALL" | "PRIVATE" | "HOUSEHOLD"
                  )
                }
                className="h-8 rounded-md border border-input bg-background px-2.5 text-xs shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="ALL">Privadas y familia</option>
                <option value="PRIVATE">Solo privadas</option>
                <option value="HOUSEHOLD">Solo familia</option>
              </select>

              <button
                type="button"
                onClick={() => setIncludeDone((prev) => !prev)}
                aria-pressed={includeDone}
                className={`h-8 rounded-md border px-2.5 text-xs font-medium transition-colors ${
                  includeDone
                    ? "border-primary bg-primary/10 text-primary"
                    : "border-input bg-background text-muted-foreground hover:text-foreground"
                }`}
              >
                {includeDone ? "Mostrando completadas" : "Incluir completadas"}
              </button>
            </div>
          </div>

          {/* Group 3: Categorías (visually separated tag pills) */}
          {categories.length > 0 && (
            <div className="flex flex-col gap-1.5 border-t border-border/60 pt-3 sm:flex-row sm:flex-wrap sm:items-center sm:gap-2.5">
              <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-muted-foreground shrink-0">
                <Tag className="h-3.5 w-3.5" />
                Categoría
              </span>
              <div className="flex flex-wrap items-center gap-1.5">
                <button
                  type="button"
                  onClick={() => onCategoryFilterChange("ALL")}
                  className={`rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                    categoryFilter === "ALL"
                      ? "border-primary bg-primary/10 text-primary"
                      : "border-border bg-background text-muted-foreground hover:text-foreground"
                  }`}
                >
                  Todas
                </button>
                {categories.map((cat) => {
                  const active = categoryFilter === cat.id;
                  return (
                    <motion.button
                      key={cat.id}
                      type="button"
                      whileTap={{ scale: 0.94 }}
                      onClick={() =>
                        onCategoryFilterChange(active ? "ALL" : cat.id)
                      }
                      className={`inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-colors ${
                        active
                          ? "border-foreground/40 bg-accent text-foreground shadow-xs"
                          : "border-border bg-background text-muted-foreground hover:text-foreground"
                      }`}
                    >
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: cat.color }}
                      />
                      {cat.name}
                    </motion.button>
                  );
                })}
              </div>
            </div>
          )}
        </div>

        {/* Featured Live Countdown Hero */}
        <AnimatePresence mode="popLayout">
          {heroItem && heroParts && (
            <motion.section
              key={heroItem.id}
              layout
              initial={{ opacity: 0, y: 16, scale: 0.98 }}
              animate={{ opacity: 1, y: 0, scale: 1 }}
              exit={{ opacity: 0, y: -12, scale: 0.98 }}
              transition={{ duration: 0.38, ease: [0.16, 1, 0.3, 1] }}
              className={`relative overflow-hidden rounded-2xl border p-4 sm:p-6 ${
                heroParts.isOverdue
                  ? "border-destructive/40 bg-destructive/5"
                  : heroIsUrgent
                    ? "border-amber-500/40 bg-amber-500/5"
                    : "border-primary/30 bg-card"
              }`}
            >
              {/* Subtle animated ambient pulse behind hero */}
              <motion.div
                aria-hidden="true"
                animate={{
                  opacity: heroIsUrgent ? [0.12, 0.24, 0.12] : [0.06, 0.13, 0.06],
                  scale: [1, 1.04, 1],
                }}
                transition={{
                  duration: heroIsUrgent ? 2.2 : 4,
                  repeat: Infinity,
                  ease: "easeInOut",
                }}
                className="pointer-events-none absolute -right-12 -top-12 h-48 w-48 rounded-full blur-3xl"
                style={{
                  backgroundColor: heroParts.isOverdue
                    ? "var(--destructive)"
                    : heroItem.categoryColor,
                }}
              />

              <div className="relative flex flex-col gap-5 lg:flex-row lg:items-center lg:justify-between">
                {/* Left: Activity details */}
                <div className="min-w-0 flex-1 space-y-3">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="relative flex h-2.5 w-2.5">
                      <span
                        className={`absolute inline-flex h-full w-full animate-ping rounded-full opacity-75 ${
                          heroParts.isOverdue ? "bg-destructive" : "bg-primary"
                        }`}
                      />
                      <span
                        className={`relative inline-flex h-2.5 w-2.5 rounded-full ${
                          heroParts.isOverdue ? "bg-destructive" : "bg-primary"
                        }`}
                      />
                    </span>
                    <span className="text-xs font-semibold text-foreground/90">
                      {heroParts.isOverdue
                        ? "Actividad vencida · Tiempo transcurrido"
                        : "Próxima actividad en curso"}
                    </span>
                    <Badge
                      variant="outline"
                      className={`h-5 gap-1 px-2 text-[11px] font-medium ${PRIORITY_BADGE[heroItem.priority].className}`}
                    >
                      <Flag className="h-3 w-3" />
                      {PRIORITY_BADGE[heroItem.priority].label}
                    </Badge>
                  </div>

                  <div className="flex items-start gap-3">
                    <AnimatedCheckButton
                      isDone={heroItem.status === "DONE"}
                      disabled={togglingId === heroItem.id}
                      label={`Marcar "${heroItem.title}" como completada`}
                      onClick={() => onToggleDone(heroItem)}
                    />
                    <button
                      type="button"
                      onClick={() => onEditActivity(heroItem)}
                      className="min-w-0 text-left space-y-1 hover:opacity-85 transition-opacity"
                    >
                      <h2 className="text-lg font-bold tracking-tight text-foreground sm:text-2xl">
                        {heroItem.title}
                      </h2>
                      {heroItem.description && (
                        <p className="line-clamp-2 text-xs text-muted-foreground sm:text-sm">
                          {heroItem.description}
                        </p>
                      )}
                    </button>
                  </div>

                  <div className="flex flex-wrap items-center gap-x-3.5 gap-y-1.5 text-xs text-muted-foreground">
                    <span className="inline-flex items-center gap-1.5 rounded-md bg-muted/60 px-2 py-0.5 font-medium text-foreground">
                      <Tag className="h-3 w-3 text-muted-foreground" />
                      <span
                        className="h-2 w-2 rounded-full"
                        style={{ backgroundColor: heroItem.categoryColor }}
                      />
                      {heroItem.categoryName}
                    </span>

                    {(() => {
                      const listInfo = listMap.get(heroItem.listId);
                      const listName = heroItem.listName ?? listInfo?.name;
                      const listVisibility =
                        heroItem.listVisibility ?? listInfo?.visibility;
                      if (!listName) return null;
                      return (
                        <span className="inline-flex items-center gap-1">
                          {listVisibility === "HOUSEHOLD" ? (
                            <Users className="h-3.5 w-3.5 shrink-0" />
                          ) : (
                            <Lock className="h-3.5 w-3.5 shrink-0" />
                          )}
                          {listName}
                        </span>
                      );
                    })()}

                    <span className="inline-flex items-center gap-1 tabular-nums">
                      <Clock className="h-3.5 w-3.5 shrink-0" />
                      {DATE_TIME_FMT.format(new Date(heroItem.scheduledAt))}
                    </span>

                    {heroItem.assignedToName && (
                      <span className="inline-flex items-center gap-1">
                        <UserIcon className="h-3.5 w-3.5 shrink-0" />
                        {heroItem.assignedToName}
                      </span>
                    )}
                  </div>
                </div>

                {/* Right: Live rolling countdown + radial seconds ring */}
                <div className="flex flex-wrap items-center justify-center gap-4 sm:flex-nowrap lg:justify-end">
                  {/* Radial seconds sweep dial */}
                  <div className="relative hidden h-24 w-24 shrink-0 items-center justify-center sm:flex">
                    <svg
                      className="h-24 w-24 -rotate-90"
                      viewBox="0 0 104 104"
                      aria-hidden="true"
                    >
                      <circle
                        cx="52"
                        cy="52"
                        r={ringRadius}
                        fill="none"
                        stroke="currentColor"
                        strokeWidth="5"
                        className="text-muted/40"
                      />
                      <motion.circle
                        cx="52"
                        cy="52"
                        r={ringRadius}
                        fill="none"
                        stroke={
                          heroParts.isOverdue
                            ? "var(--destructive)"
                            : heroItem.categoryColor
                        }
                        strokeWidth="5"
                        strokeLinecap="round"
                        strokeDasharray={ringCircumference}
                        animate={{ strokeDashoffset: ringOffset }}
                        transition={{ duration: 0.45, ease: [0.16, 1, 0.3, 1] }}
                      />
                    </svg>
                    <div className="absolute inset-0 flex flex-col items-center justify-center">
                      <Timer
                        className={`h-5 w-5 ${
                          heroParts.isOverdue
                            ? "text-destructive"
                            : "text-primary"
                        }`}
                      />
                      <span className="mt-0.5 text-[10px] font-semibold tabular-nums text-muted-foreground">
                        {pad2(heroParts.seconds)}s
                      </span>
                    </div>
                  </div>

                  {/* Rolling 4-block digits */}
                  <div className="flex items-start gap-2 sm:gap-2.5">
                    <RollingDigitBox
                      value={pad2(heroParts.days)}
                      label="Días"
                      urgent={heroParts.isOverdue}
                    />
                    <span className="mt-3.5 text-lg font-bold text-muted-foreground sm:mt-4">
                      :
                    </span>
                    <RollingDigitBox
                      value={pad2(heroParts.hours)}
                      label="Horas"
                      urgent={heroParts.isOverdue}
                    />
                    <span className="mt-3.5 text-lg font-bold text-muted-foreground sm:mt-4">
                      :
                    </span>
                    <RollingDigitBox
                      value={pad2(heroParts.minutes)}
                      label="Min"
                      urgent={heroParts.isOverdue}
                    />
                    <span className="mt-3.5 text-lg font-bold text-muted-foreground sm:mt-4">
                      :
                    </span>
                    <RollingDigitBox
                      value={pad2(heroParts.seconds)}
                      label="Seg"
                      urgent={heroParts.isOverdue}
                    />
                  </div>
                </div>
              </div>
            </motion.section>
          )}
        </AnimatePresence>

        {/* Empty State */}
        {filteredItems.length === 0 ? (
          <motion.div
            initial={{ opacity: 0, y: 8 }}
            animate={{ opacity: 1, y: 0 }}
            className="rounded-xl border border-dashed bg-card/60 px-6 py-12 text-center space-y-3"
          >
            <p className="text-sm font-medium text-foreground">
              {items.length === 0
                ? "Todavía no tienes actividades programadas."
                : "No hay actividades para los filtros seleccionados."}
            </p>
            <p className="text-xs text-muted-foreground">
              {items.length === 0
                ? "Crea tu primera actividad con fecha y hora para ver el cronómetro en vivo."
                : "Prueba ampliando la ventana de tiempo o limpiando los filtros."}
            </p>
            <div className="flex flex-wrap justify-center gap-2 pt-1">
              {hasActiveFilters && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  onClick={resetFilters}
                >
                  <RotateCcw className="mr-1.5 h-4 w-4" />
                  Ver todas
                </Button>
              )}
              {canCreateActivity && (
                <Button type="button" size="sm" onClick={onCreateActivity}>
                  <Plus className="mr-1.5 h-4 w-4" />
                  Nueva actividad
                </Button>
              )}
            </div>
          </motion.div>
        ) : (
          /* Chronological Countdown Stream */
          queueItems.length > 0 && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between px-1">
                <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                  Siguientes en orden cronológico ({queueItems.length})
                </h3>
                <span className="text-[11px] text-muted-foreground">
                  Ordenadas por hora
                </span>
              </div>

              <div className="space-y-2.5">
                <AnimatePresence mode="popLayout">
                  {queueItems.map((item, idx) => {
                    const isDone = item.status === "DONE";
                    const parts = getCountdownParts(item.scheduledAt, nowMs);
                    const progress = getUrgencyProgress(parts);
                    const listInfo = listMap.get(item.listId);
                    const listName = item.listName ?? listInfo?.name;
                    const listVisibility =
                      item.listVisibility ?? listInfo?.visibility;
                    const priorityMeta = PRIORITY_BADGE[item.priority];

                    return (
                      <motion.div
                        key={item.id}
                        layout
                        initial={{ opacity: 0, y: 14 }}
                        animate={{ opacity: 1, y: 0 }}
                        exit={{ opacity: 0, x: 24, scale: 0.96 }}
                        transition={{
                          layout: {
                            type: "spring",
                            stiffness: 380,
                            damping: 32,
                          },
                          opacity: { duration: 0.25 },
                          y: {
                            duration: 0.3,
                            delay: Math.min(idx * 0.04, 0.24),
                            ease: [0.16, 1, 0.3, 1],
                          },
                        }}
                        className="group"
                      >
                        <div
                          className={`rounded-xl border bg-card p-3.5 transition-[transform,border-color,box-shadow] duration-200 group-hover:-translate-y-0.5 group-hover:border-primary/40 group-hover:shadow-sm ${
                            isDone ? "opacity-65" : ""
                          }`}
                        >
                          <div className="flex items-start gap-3">
                            <AnimatedCheckButton
                              isDone={isDone}
                              disabled={togglingId === item.id}
                              label={
                                isDone
                                  ? `Marcar "${item.title}" como pendiente`
                                  : `Marcar "${item.title}" como completada`
                              }
                              onClick={() => onToggleDone(item)}
                            />

                            <button
                              type="button"
                              onClick={() => onEditActivity(item)}
                              className="min-w-0 flex-1 text-left space-y-2"
                            >
                              <div className="flex flex-col gap-2 sm:flex-row sm:items-start sm:justify-between">
                                <div className="min-w-0 space-y-0.5">
                                  <div
                                    className={`text-sm font-semibold leading-snug ${
                                      isDone
                                        ? "line-through text-muted-foreground"
                                        : "text-foreground"
                                    }`}
                                  >
                                    {item.title}
                                  </div>
                                  {item.description && (
                                    <p className="line-clamp-1 text-xs text-muted-foreground">
                                      {item.description}
                                    </p>
                                  )}
                                </div>

                                {/* Live compact countdown badge */}
                                <div className="flex shrink-0 flex-wrap items-center gap-1.5">
                                  {!isDone && (
                                    <span
                                      className={`inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1 text-xs font-semibold tabular-nums ${
                                        parts.isOverdue
                                          ? "border-destructive/35 bg-destructive/10 text-destructive"
                                          : parts.diffMs < 2 * 60 * 60 * 1000
                                            ? "border-amber-500/40 bg-amber-500/12 text-amber-800 dark:text-amber-300"
                                            : "border-primary/25 bg-primary/10 text-primary"
                                      }`}
                                    >
                                      <Timer className="h-3.5 w-3.5 shrink-0" />
                                      {formatCompactCountdown(parts)}
                                    </span>
                                  )}
                                  <Badge
                                    variant="outline"
                                    className={`h-6 gap-1 px-2 text-[11px] font-medium ${priorityMeta.className}`}
                                  >
                                    <Flag className="h-3 w-3" />
                                    {priorityMeta.label}
                                  </Badge>
                                </div>
                              </div>

                              {/* Metadata row */}
                              <div className="flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-muted-foreground">
                                <span className="inline-flex items-center gap-1.5 rounded-md bg-muted/60 px-2 py-0.5 font-medium text-foreground/90">
                                  <Tag className="h-3 w-3 text-muted-foreground" />
                                  <span
                                    className="h-2 w-2 rounded-full"
                                    style={{
                                      backgroundColor: item.categoryColor,
                                    }}
                                  />
                                  {item.categoryName}
                                </span>

                                {listName && (
                                  <span className="inline-flex items-center gap-1">
                                    {listVisibility === "HOUSEHOLD" ? (
                                      <Users className="h-3 w-3 shrink-0" />
                                    ) : (
                                      <Lock className="h-3 w-3 shrink-0" />
                                    )}
                                    {listName}
                                  </span>
                                )}

                                <span className="inline-flex items-center gap-1 tabular-nums">
                                  <Clock className="h-3 w-3 shrink-0" />
                                  {DATE_TIME_FMT.format(
                                    new Date(item.scheduledAt)
                                  )}
                                </span>

                                {item.assignedToName && (
                                  <span className="inline-flex items-center gap-1">
                                    <UserIcon className="h-3 w-3 shrink-0" />
                                    {item.assignedToName}
                                  </span>
                                )}
                              </div>

                              {/* Animated urgency bar */}
                              {!isDone && (
                                <div className="h-1 w-full overflow-hidden rounded-full bg-muted/60">
                                  <motion.div
                                    className="h-full origin-left rounded-full"
                                    style={{
                                      backgroundColor: parts.isOverdue
                                        ? "var(--destructive)"
                                        : item.categoryColor,
                                    }}
                                    initial={{ scaleX: 0 }}
                                    animate={{ scaleX: progress }}
                                    transition={{
                                      duration: 0.5,
                                      ease: [0.16, 1, 0.3, 1],
                                    }}
                                  />
                                </div>
                              )}
                            </button>
                          </div>
                        </div>
                      </motion.div>
                    );
                  })}
                </AnimatePresence>
              </div>
            </div>
          )
        )}
      </div>
    </MotionConfig>
  );
}
