"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  CalendarDays,
  ChevronLeft,
  ChevronRight,
  Home,
  Loader2,
  Lock,
  LogOut,
  Plus,
  Users,
} from "lucide-react";
import {
  useMealCalendarStore,
  type MealEntryItem,
} from "@/stores/meal-calendar-store";
import type {
  CreateCalendarInput,
  CreateMealEntryInput,
  MealTypeValue,
} from "@/modules/meals/meals.schemas";
import { addDaysIsoDate, parseUtcDate } from "@/modules/meals/week-utils";
import { apiRequest } from "@/lib/api/client";
import { WeeklyCalendarGrid } from "@/components/meals/weekly-calendar-grid";
import { MealEntryDialog } from "@/components/meals/meal-entry-dialog";
import { CreateCalendarDialog } from "@/components/meals/create-calendar-dialog";
import { Badge } from "@/components/ui/badge";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

function formatWeekRangeLabel(weekStart: string): string {
  const start = parseUtcDate(weekStart);
  const end = parseUtcDate(addDaysIsoDate(weekStart, 6));
  const fmt: Intl.DateTimeFormatOptions = {
    month: "short",
    day: "numeric",
    timeZone: "UTC",
  };
  return `${start.toLocaleDateString("en-US", fmt)} – ${end.toLocaleDateString(
    "en-US",
    { ...fmt, year: "numeric" }
  )}`;
}

export default function MealsPage() {
  const router = useRouter();
  const {
    user,
    households,
    calendars,
    selectedCalendarId,
    weekStart,
    entries,
    isInitializing,
    isLoadingEntries,
    error,
    loadSessionAndCalendars,
    selectCalendar,
    goToPreviousWeek,
    goToNextWeek,
    goToCurrentWeek,
    createCalendar,
    createEntry,
    updateEntry,
    deleteEntry,
    logout,
  } = useMealCalendarStore();

  const [createCalendarOpen, setCreateCalendarOpen] = useState(false);
  const [createHouseholdOpen, setCreateHouseholdOpen] = useState(false);
  const [householdName, setHouseholdName] = useState("");
  const [householdSubmitting, setHouseholdSubmitting] = useState(false);
  const [householdError, setHouseholdError] = useState<string | null>(null);

  const [mealDialogOpen, setMealDialogOpen] = useState(false);
  const [dialogDate, setDialogDate] = useState(weekStart);
  const [dialogMealType, setDialogMealType] =
    useState<MealTypeValue>("LUNCH");
  const [editingEntry, setEditingEntry] = useState<MealEntryItem | null>(null);

  useEffect(() => {
    let active = true;
    loadSessionAndCalendars().then((authenticated) => {
      if (active && !authenticated) {
        router.replace("/login");
      }
    });
    return () => {
      active = false;
    };
  }, [loadSessionAndCalendars, router]);

  const selectedCalendar = useMemo(
    () => calendars.find((c) => c.id === selectedCalendarId) ?? null,
    [calendars, selectedCalendarId]
  );

  const availableCooks = useMemo(() => {
    if (!selectedCalendar) return [];
    if (
      selectedCalendar.visibility === "HOUSEHOLD" &&
      selectedCalendar.householdId
    ) {
      const hh = households.find((h) => h.id === selectedCalendar.householdId);
      return hh?.members ?? [];
    }
    if (user) {
      return [
        {
          userId: user.id,
          email: user.email,
          displayName: user.displayName,
          avatarUrl: user.avatarUrl,
          role: "ADMIN" as const,
        },
      ];
    }
    return [];
  }, [selectedCalendar, households, user]);

  const handleOpenAddMeal = (date: string, mealType: MealTypeValue) => {
    setEditingEntry(null);
    setDialogDate(date);
    setDialogMealType(mealType);
    setMealDialogOpen(true);
  };

  const handleOpenEditMeal = (entry: MealEntryItem) => {
    setEditingEntry(entry);
    setDialogDate(entry.date);
    setDialogMealType(entry.mealType);
    setMealDialogOpen(true);
  };

  const handleSaveMeal = async (
    values: CreateMealEntryInput,
    editingId?: string
  ) => {
    if (editingId) {
      await updateEntry(editingId, values);
    } else {
      await createEntry(values);
    }
  };

  const handleCreateCalendar = async (input: CreateCalendarInput) => {
    await createCalendar(input);
  };

  const handleCreateHousehold = async (e: React.FormEvent) => {
    e.preventDefault();
    if (householdName.trim().length < 2) {
      setHouseholdError("Household name must be at least 2 characters");
      return;
    }
    setHouseholdSubmitting(true);
    setHouseholdError(null);
    try {
      await apiRequest("/api/v1/households", {
        method: "POST",
        body: JSON.stringify({ name: householdName.trim() }),
      });
      setHouseholdName("");
      setCreateHouseholdOpen(false);
      await loadSessionAndCalendars();
    } catch (err) {
      setHouseholdError(
        err instanceof Error ? err.message : "Failed to create household"
      );
    } finally {
      setHouseholdSubmitting(false);
    }
  };

  const handleLogout = async () => {
    await logout();
    router.replace("/login");
  };

  if (isInitializing) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-muted/20">
        <div className="flex items-center gap-2 text-sm text-muted-foreground">
          <Loader2 className="h-4 w-4 animate-spin" />
          Loading your weekly planner...
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <div className="min-h-screen bg-muted/20">
      {/* Top navigation */}
      <header className="sticky top-0 z-20 border-b bg-background/95 backdrop-blur-sm">
        <div className="mx-auto flex h-14 max-w-7xl items-center justify-between px-4 sm:px-6">
          <div className="flex items-center gap-6">
            <div className="flex items-center gap-2 font-semibold tracking-tight">
              <div className="flex h-8 w-8 items-center justify-center rounded-lg bg-primary text-primary-foreground">
                <CalendarDays className="h-4 w-4" />
              </div>
              <span>Full Daily</span>
            </div>

            <nav className="hidden items-center gap-1 sm:flex">
              <Button variant="secondary" size="sm" className="h-8">
                Meals
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="h-8 text-muted-foreground"
                disabled
              >
                Expenses
                <Badge variant="outline" className="ml-1.5 text-[10px]">
                  Soon
                </Badge>
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="h-8 text-muted-foreground"
                disabled
              >
                Activities
                <Badge variant="outline" className="ml-1.5 text-[10px]">
                  Soon
                </Badge>
              </Button>
            </nav>
          </div>

          <div className="flex items-center gap-3">
            <div className="hidden text-right sm:block">
              <div className="text-xs font-medium">{user.displayName}</div>
              <div className="text-[11px] text-muted-foreground">
                {user.email}
              </div>
            </div>
            <Button
              variant="outline"
              size="sm"
              onClick={handleLogout}
              className="gap-1.5"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </Button>
          </div>
        </div>
      </header>

      {/* Main workspace */}
      <main className="mx-auto max-w-7xl space-y-5 px-4 py-6 sm:px-6">
        {error && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-2.5 text-sm text-destructive">
            {error}
          </div>
        )}

        {/* Toolbar */}
        <div className="flex flex-col gap-4 rounded-xl border bg-card p-4 shadow-xs lg:flex-row lg:items-center lg:justify-between">
          <div className="flex flex-wrap items-center gap-2.5">
            {calendars.length > 0 && (
              <select
                aria-label="Select meal calendar"
                value={selectedCalendarId ?? ""}
                onChange={(e) => selectCalendar(e.target.value)}
                className="h-9 min-w-[220px] rounded-md border border-input bg-background px-3 text-sm font-medium shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {calendars.map((cal) => (
                  <option key={cal.id} value={cal.id}>
                    {cal.name}{" "}
                    {cal.visibility === "HOUSEHOLD" && cal.householdName
                      ? `(${cal.householdName})`
                      : "(Private)"}
                  </option>
                ))}
              </select>
            )}

            {selectedCalendar && (
              <Badge
                variant={
                  selectedCalendar.visibility === "HOUSEHOLD"
                    ? "default"
                    : "secondary"
                }
                className="gap-1"
              >
                {selectedCalendar.visibility === "HOUSEHOLD" ? (
                  <>
                    <Users className="h-3 w-3" />
                    Family Shared
                  </>
                ) : (
                  <>
                    <Lock className="h-3 w-3" />
                    Private
                  </>
                )}
              </Badge>
            )}

            <Button
              variant="outline"
              size="sm"
              onClick={() => setCreateCalendarOpen(true)}
              className="gap-1.5"
            >
              <Plus className="h-3.5 w-3.5" />
              New calendar
            </Button>

            <Button
              variant="ghost"
              size="sm"
              onClick={() => setCreateHouseholdOpen(true)}
              className="gap-1.5 text-muted-foreground"
            >
              <Home className="h-3.5 w-3.5" />
              New family
            </Button>
          </div>

          {/* Week navigator */}
          <div className="flex items-center justify-between gap-2 lg:justify-end">
            <div className="flex items-center rounded-lg border bg-background p-0.5">
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={goToPreviousWeek}
                aria-label="Previous week"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="ghost"
                size="sm"
                className="h-8 px-2.5 text-xs"
                onClick={goToCurrentWeek}
              >
                Today
              </Button>
              <Button
                variant="ghost"
                size="icon"
                className="h-8 w-8"
                onClick={goToNextWeek}
                aria-label="Next week"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>

            <div className="min-w-[165px] text-right text-sm font-medium">
              {formatWeekRangeLabel(weekStart)}
            </div>
          </div>
        </div>

        {/* Grid or empty state */}
        {selectedCalendar ? (
          <WeeklyCalendarGrid
            weekStart={weekStart}
            entries={entries}
            isLoading={isLoadingEntries}
            onAddMeal={handleOpenAddMeal}
            onEditMeal={handleOpenEditMeal}
          />
        ) : (
          <Card className="border-dashed">
            <CardHeader className="text-center">
              <CardTitle>No meal calendar yet</CardTitle>
              <CardDescription>
                Create a private calendar or a shared family calendar to start
                planning your week.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex justify-center pb-8">
              <Button
                onClick={() => setCreateCalendarOpen(true)}
                className="gap-1.5"
              >
                <Plus className="h-4 w-4" />
                Create your first calendar
              </Button>
            </CardContent>
          </Card>
        )}
      </main>

      {/* Dialogs */}
      <CreateCalendarDialog
        open={createCalendarOpen}
        onOpenChange={setCreateCalendarOpen}
        households={households}
        onSubmitCalendar={handleCreateCalendar}
      />

      <MealEntryDialog
        open={mealDialogOpen}
        onOpenChange={setMealDialogOpen}
        initialDate={dialogDate}
        initialMealType={dialogMealType}
        editingEntry={editingEntry}
        availableCooks={availableCooks}
        onSave={handleSaveMeal}
        onDelete={deleteEntry}
      />

      <Dialog open={createHouseholdOpen} onOpenChange={setCreateHouseholdOpen}>
        <DialogContent className="sm:max-w-sm">
          <DialogHeader>
            <DialogTitle>Create family household</DialogTitle>
            <DialogDescription>
              Households let you share meal calendars with family members while
              keeping personal items private.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateHousehold} className="space-y-4">
            {householdError && (
              <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {householdError}
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="household-name">Family / Household name</Label>
              <Input
                id="household-name"
                placeholder="e.g. Smith Family"
                value={householdName}
                onChange={(e) => setHouseholdName(e.target.value)}
              />
            </div>
            <DialogFooter className="gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => setCreateHouseholdOpen(false)}
              >
                Cancel
              </Button>
              <Button type="submit" disabled={householdSubmitting}>
                {householdSubmitting && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Create
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </div>
  );
}
