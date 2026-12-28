"use client";

import { Plus, ChefHat } from "lucide-react";
import type { MealTypeValue } from "@/modules/meals/meals.schemas";
import {
  formatUtcDate,
  getWeekDates,
  parseUtcDate,
} from "@/modules/meals/week-utils";
import type { MealEntryItem } from "@/stores/meal-calendar-store";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";

const MEAL_SLOTS: { type: MealTypeValue; label: string; accent: string }[] = [
  { type: "BREAKFAST", label: "Breakfast", accent: "bg-amber-500/15 text-amber-700 dark:text-amber-300" },
  { type: "LUNCH", label: "Lunch", accent: "bg-emerald-500/15 text-emerald-700 dark:text-emerald-300" },
  { type: "SNACK", label: "Snack", accent: "bg-sky-500/15 text-sky-700 dark:text-sky-300" },
  { type: "DINNER", label: "Dinner", accent: "bg-violet-500/15 text-violet-700 dark:text-violet-300" },
];

const DAY_NAMES = ["Mon", "Tue", "Wed", "Thu", "Fri", "Sat", "Sun"];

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
  const weekDates = getWeekDates(weekStart);
  const todayIso = formatUtcDate(new Date());

  const getEntriesForSlot = (date: string, mealType: MealTypeValue) =>
    entries.filter((e) => e.date === date && e.mealType === mealType);

  return (
    <div className="overflow-x-auto rounded-xl border bg-card shadow-xs">
      <div className="min-w-[840px]">
        {/* Day headers */}
        <div className="grid grid-cols-[110px_repeat(7,minmax(0,1fr))] border-b bg-muted/40">
          <div className="p-3 text-xs font-medium uppercase tracking-wider text-muted-foreground">
            Meal
          </div>
          {weekDates.map((isoDate, idx) => {
            const d = parseUtcDate(isoDate);
            const dayNum = d.getUTCDate();
            const monthShort = d.toLocaleString("en-US", {
              month: "short",
              timeZone: "UTC",
            });
            const isToday = isoDate === todayIso;

            return (
              <div
                key={isoDate}
                className={`border-l px-3 py-2.5 text-center ${
                  isToday ? "bg-primary/5" : ""
                }`}
              >
                <div className="text-xs font-medium text-muted-foreground">
                  {DAY_NAMES[idx]}
                </div>
                <div className="mt-0.5 flex items-center justify-center gap-1">
                  <span
                    className={`inline-flex h-6 min-w-6 items-center justify-center rounded-full px-1.5 text-sm font-semibold ${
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
            className="grid grid-cols-[110px_repeat(7,minmax(0,1fr))] border-b last:border-b-0"
          >
            <div className="flex items-start p-3">
              <span
                className={`inline-flex rounded-md px-2 py-1 text-xs font-medium ${slot.accent}`}
              >
                {slot.label}
              </span>
            </div>

            {weekDates.map((isoDate) => {
              const slotEntries = getEntriesForSlot(isoDate, slot.type);
              const isToday = isoDate === todayIso;

              return (
                <div
                  key={`${isoDate}-${slot.type}`}
                  className={`group flex min-h-[104px] flex-col justify-between gap-1.5 border-l p-2 transition-colors ${
                    isToday ? "bg-primary/[0.02]" : ""
                  }`}
                >
                  <div className="space-y-1.5">
                    {slotEntries.map((entry) => (
                      <button
                        key={entry.id}
                        type="button"
                        onClick={() => onEditMeal(entry)}
                        className="w-full rounded-lg border bg-background p-2 text-left shadow-2xs transition hover:border-primary/40 hover:shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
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
                          <div className="mt-1.5 flex items-center gap-1">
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
                    ))}
                  </div>

                  <Button
                    type="button"
                    variant="ghost"
                    size="sm"
                    onClick={() => onAddMeal(isoDate, slot.type)}
                    disabled={isLoading}
                    className="h-7 w-full justify-center gap-1 text-xs text-muted-foreground opacity-60 transition group-hover:opacity-100 hover:text-foreground"
                  >
                    <Plus className="h-3.5 w-3.5" />
                    <span className="sr-only sm:not-sr-only">Add</span>
                  </Button>
                </div>
              );
            })}
          </div>
        ))}
      </div>
    </div>
  );
}
