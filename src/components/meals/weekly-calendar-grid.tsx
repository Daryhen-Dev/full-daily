"use client";

import { useMemo, useState } from "react";
import { ChefHat, Plus } from "lucide-react";
import type { MealTypeValue } from "@/modules/meals/meals.schemas";
import {
  formatUtcDate,
  getWeekDates,
  parseUtcDate,
} from "@/modules/meals/week-utils";
import type { MealEntryItem } from "@/stores/meal-calendar-store";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import { Skeleton } from "@/components/ui/skeleton";

const MEAL_SLOTS: { type: MealTypeValue; label: string; dotClass: string }[] = [
  { type: "BREAKFAST", label: "Desayuno", dotClass: "bg-amber-500" },
  { type: "LUNCH", label: "Almuerzo", dotClass: "bg-emerald-600" },
  { type: "SNACK", label: "Merienda", dotClass: "bg-sky-500" },
  { type: "DINNER", label: "Cena", dotClass: "bg-violet-500" },
];

const DAY_SHORT = ["Lun", "Mar", "Mié", "Jue", "Vie", "Sáb", "Dom"];
const DAY_FULL = [
  "Lunes",
  "Martes",
  "Miércoles",
  "Jueves",
  "Viernes",
  "Sábado",
  "Domingo",
];

interface WeeklyCalendarGridProps {
  weekStart: string;
  entries: MealEntryItem[];
  isLoading: boolean;
  onAddMeal: (date: string, mealType: MealTypeValue) => void;
  onEditMeal: (entry: MealEntryItem) => void;
}

export function WeeklyCalendarGrid({
  weekStart,
  entries,
  isLoading,
  onAddMeal,
  onEditMeal,
}: WeeklyCalendarGridProps) {
  const weekDates = useMemo(() => getWeekDates(weekStart), [weekStart]);
  const todayIso = formatUtcDate(new Date());

  const defaultDayIndex = useMemo(() => {
    const idx = weekDates.indexOf(todayIso);
    return idx >= 0 ? idx : 0;
  }, [weekDates, todayIso]);

  const [selectedDayOffset, setSelectedDayOffset] = useState<number | null>(
    null
  );
  const activeDayIndex =
    selectedDayOffset !== null && selectedDayOffset < 7
      ? selectedDayOffset
      : defaultDayIndex;
  const activeDayIso = weekDates[activeDayIndex] ?? weekDates[0];

  const getEntriesForSlot = (date: string, mealType: MealTypeValue) =>
    entries.filter((e) => e.date === date && e.mealType === mealType);

  const countEntriesForDay = (date: string) =>
    entries.filter((e) => e.date === date).length;

  const activeDayDateObj = parseUtcDate(activeDayIso);
  const activeDayLabel = `${DAY_FULL[activeDayIndex]}, ${activeDayDateObj.toLocaleDateString(
    "es-ES",
    { day: "numeric", month: "short", timeZone: "UTC" }
  )}`;

  return (
    <div className="space-y-4">
      {/* ================================================================
          MOBILE-FIRST VIEW (< lg): 7-day pill strip + vertical day agenda
          ================================================================ */}
      <div className="space-y-4 lg:hidden">
        {/* 7-day selector strip */}
        <div
          role="tablist"
          aria-label="Días de la semana"
          className="grid grid-cols-7 gap-1 rounded-xl border bg-card p-1.5 shadow-2xs"
        >
          {weekDates.map((isoDate, idx) => {
            const dayNum = parseUtcDate(isoDate).getUTCDate();
            const isSelected = idx === activeDayIndex;
            const isToday = isoDate === todayIso;
            const count = countEntriesForDay(isoDate);

            return (
              <button
                key={isoDate}
                type="button"
                role="tab"
                aria-selected={isSelected}
                onClick={() => setSelectedDayOffset(idx)}
                className={`flex min-h-[58px] flex-col items-center justify-center gap-0.5 rounded-lg px-1 py-1.5 transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${
                  isSelected
                    ? "bg-primary text-primary-foreground shadow-xs"
                    : isToday
                      ? "bg-accent text-accent-foreground"
                      : "text-muted-foreground hover:bg-accent/60 hover:text-foreground"
                }`}
              >
                <span className="text-[11px] font-medium">
                  {DAY_SHORT[idx]}
                </span>
                <span className="tabular-nums text-sm font-semibold">
                  {dayNum}
                </span>
                <span
                  className={`h-1.5 w-1.5 rounded-full ${
                    count > 0
                      ? isSelected
                        ? "bg-primary-foreground"
                        : "bg-primary"
                      : "bg-transparent"
                  }`}
                />
              </button>
            );
          })}
        </div>

        {/* Selected day header */}
        <div className="flex items-center justify-between px-0.5">
          <h2 className="text-base font-semibold tracking-tight">
            {activeDayLabel}
          </h2>
          <span className="tabular-nums text-xs text-muted-foreground">
            {countEntriesForDay(activeDayIso)}{" "}
            {countEntriesForDay(activeDayIso) === 1 ? "comida" : "comidas"}
          </span>
        </div>

        {/* Selected day vertical meal slots */}
        <div className="space-y-3">
          {MEAL_SLOTS.map((slot) => {
            const slotEntries = getEntriesForSlot(activeDayIso, slot.type);

            return (
              <section
                key={slot.type}
                className="rounded-xl border bg-card p-3.5 shadow-2xs"
              >
                <div className="mb-2.5 flex items-center justify-between">
                  <div className="flex items-center gap-2">
                    <span
                      className={`h-2 w-2 rounded-full ${slot.dotClass}`}
                    />
                    <h3 className="text-sm font-semibold">{slot.label}</h3>
                  </div>
                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    disabled={isLoading}
                    onClick={() => onAddMeal(activeDayIso, slot.type)}
                    className="h-8 gap-1 px-2.5 text-xs text-primary hover:bg-primary/10 hover:text-primary"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    Agregar
                  </Button>
                </div>

                {isLoading ? (
                  <Skeleton className="h-12 w-full rounded-lg" />
                ) : slotEntries.length === 0 ? (
                  <button
                    type="button"
                    onClick={() => onAddMeal(activeDayIso, slot.type)}
                    className="flex min-h-[44px] w-full items-center justify-center rounded-lg border border-dashed border-border/80 text-xs text-muted-foreground transition-colors hover:border-primary/40 hover:bg-accent/40 hover:text-foreground"
                  >
                    Planificar {slot.label.toLowerCase()}
                  </button>
                ) : (
                  <div className="space-y-2">
                    {slotEntries.map((entry) => (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => onEditMeal(entry)}
                        className="flex min-h-[48px] w-full flex-col gap-1 rounded-lg bg-muted/55 px-3 py-2.5 text-left transition-colors hover:bg-accent focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <span className="text-sm font-medium leading-snug text-foreground">
                            {entry.customTitle || entry.recipeTitle}
                          </span>
                          {entry.assignedCookName && (
                            <Badge
                              variant="secondary"
                              className="shrink-0 gap-1 px-2 text-[11px] font-normal"
                            >
                              <ChefHat className="h-3 w-3" />
                              {entry.assignedCookName.split(" ")[0]}
                            </Badge>
                          )}
                        </div>
                        {entry.notes && (
                          <p className="text-xs text-muted-foreground line-clamp-2">
                            {entry.notes}
                          </p>
                        )}
                      </button>
                    ))}
                  </div>
                )}
              </section>
            );
          })}
        </div>
      </div>

      {/* ================================================================
          DESKTOP VIEW (lg+): 7-day x 4-slot weekly planner matrix
          ================================================================ */}
      <div className="hidden overflow-x-auto rounded-xl border bg-card shadow-2xs lg:block">
        <div className="min-w-[860px]">
          {/* Day headers */}
          <div className="grid grid-cols-[118px_repeat(7,minmax(0,1fr))] border-b bg-muted/40">
            <div className="flex items-center px-3.5 py-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">
              Comida
            </div>
            {weekDates.map((isoDate, idx) => {
              const d = parseUtcDate(isoDate);
              const dayNum = d.getUTCDate();
              const monthShort = d.toLocaleString("es-ES", {
                month: "short",
                timeZone: "UTC",
              });
              const isToday = isoDate === todayIso;

              return (
                <div
                  key={isoDate}
                  className={`border-l px-2.5 py-2.5 text-center ${
                    isToday ? "bg-primary/8" : ""
                  }`}
                >
                  <div className="text-xs font-medium text-muted-foreground">
                    {DAY_SHORT[idx]}
                  </div>
                  <div className="mt-1 flex items-center justify-center gap-1">
                    <span
                      className={`tabular-nums inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-sm font-semibold ${
                        isToday
                          ? "bg-primary text-primary-foreground"
                          : "text-foreground"
                      }`}
                    >
                      {dayNum}
                    </span>
                    <span className="text-xs text-muted-foreground">
                      {monthShort}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          {/* Meal rows */}
          {MEAL_SLOTS.map((slot) => (
            <div
              key={slot.type}
              className="grid grid-cols-[118px_repeat(7,minmax(0,1fr))] border-b last:border-b-0"
            >
              <div className="flex items-start gap-2 px-3.5 py-3">
                <span
                  className={`mt-1.5 h-2 w-2 shrink-0 rounded-full ${slot.dotClass}`}
                />
                <span className="text-xs font-semibold text-foreground">
                  {slot.label}
                </span>
              </div>

              {weekDates.map((isoDate) => {
                const slotEntries = getEntriesForSlot(isoDate, slot.type);
                const isToday = isoDate === todayIso;

                return (
                  <div
                    key={`${isoDate}-${slot.type}`}
                    className={`group flex min-h-[112px] flex-col justify-between gap-1.5 border-l p-2 transition-colors ${
                      isToday ? "bg-primary/[0.03]" : ""
                    }`}
                  >
                    <div className="space-y-1.5">
                      {isLoading ? (
                        <Skeleton className="h-12 w-full rounded-lg" />
                      ) : (
                        slotEntries.map((entry) => (
                          <button
                            key={entry.id}
                            type="button"
                            onClick={() => onEditMeal(entry)}
                            className="w-full rounded-lg border border-border/80 bg-background p-2 text-left transition-colors hover:border-primary/45 hover:bg-accent/40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
                          >
                            <div className="line-clamp-2 text-xs font-medium leading-snug text-foreground">
                              {entry.customTitle || entry.recipeTitle}
                            </div>
                            {entry.notes && (
                              <p className="mt-1 line-clamp-1 text-[11px] text-muted-foreground">
                                {entry.notes}
                              </p>
                            )}
                            {entry.assignedCookName && (
                              <div className="mt-1.5 flex items-center">
                                <Badge
                                  variant="secondary"
                                  className="h-4 gap-1 px-1.5 text-[10px] font-normal"
                                >
                                  <ChefHat className="h-2.5 w-2.5" />
                                  {entry.assignedCookName.split(" ")[0]}
                                </Badge>
                              </div>
                            )}
                          </button>
                        ))
                      )}
                    </div>

                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      onClick={() => onAddMeal(isoDate, slot.type)}
                      disabled={isLoading}
                      className="h-7 w-full justify-center gap-1 text-xs text-muted-foreground opacity-50 transition-opacity group-hover:opacity-100 hover:text-foreground"
                    >
                      <Plus className="h-3.5 w-3.5" />
                      <span>Agregar</span>
                    </Button>
                  </div>
                );
              })}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}
