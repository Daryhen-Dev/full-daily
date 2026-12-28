"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  ChevronLeft,
  ChevronRight,
  Loader2,
  Lock,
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
import {
  addDaysIsoDate,
  formatUtcDate,
  parseUtcDate,
} from "@/modules/meals/week-utils";
import { apiRequest } from "@/lib/api/client";
import { AppShell } from "@/components/layout/app-shell";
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
import { Skeleton } from "@/components/ui/skeleton";

function formatWeekRangeLabel(weekStart: string): string {
  const start = parseUtcDate(weekStart);
  const end = parseUtcDate(addDaysIsoDate(weekStart, 6));
  const fmt: Intl.DateTimeFormatOptions = {
    day: "numeric",
    month: "short",
    timeZone: "UTC",
  };
  return `${start.toLocaleDateString("es-ES", fmt)} – ${end.toLocaleDateString(
    "es-ES",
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
  const [dialogDate, setDialogDate] = useState(formatUtcDate(new Date()));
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
      setHouseholdError("El nombre del grupo debe tener al menos 2 caracteres");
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
        err instanceof Error ? err.message : "No se pudo crear el grupo familiar"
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
      <div className="flex min-h-screen bg-background">
        <div className="hidden w-64 border-r bg-sidebar p-4 lg:block">
          <Skeleton className="h-8 w-36 rounded-lg" />
          <div className="mt-6 space-y-2">
            <Skeleton className="h-9 w-full rounded-lg" />
            <Skeleton className="h-9 w-full rounded-lg" />
            <Skeleton className="h-9 w-full rounded-lg" />
          </div>
        </div>
        <div className="flex-1 p-4 sm:p-6 space-y-4">
          <Skeleton className="h-12 w-full max-w-md rounded-xl" />
          <Skeleton className="h-[420px] w-full rounded-xl" />
        </div>
      </div>
    );
  }

  if (!user) {
    return null;
  }

  return (
    <AppShell
      user={user}
      calendars={calendars}
      selectedCalendarId={selectedCalendarId}
      onSelectCalendar={selectCalendar}
      onOpenNewCalendar={() => setCreateCalendarOpen(true)}
      onOpenNewHousehold={() => setCreateHouseholdOpen(true)}
      onLogout={handleLogout}
    >
      <div className="space-y-5">
        {error && (
          <div className="rounded-lg border border-destructive/30 bg-destructive/10 px-4 py-2.5 text-sm text-destructive">
            {error}
          </div>
        )}

        {/* Workspace header & week navigator */}
        <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="hidden lg:flex items-center gap-3 min-w-0">
            <h1 className="truncate text-xl font-semibold tracking-tight">
              {selectedCalendar?.name ?? "Planificador semanal de comidas"}
            </h1>
            {selectedCalendar && (
              <Badge
                variant={
                  selectedCalendar.visibility === "HOUSEHOLD"
                    ? "default"
                    : "secondary"
                }
                className="shrink-0 gap-1"
              >
                {selectedCalendar.visibility === "HOUSEHOLD" ? (
                  <>
                    <Users className="h-3 w-3" />
                    {selectedCalendar.householdName ?? "Compartido con familia"}
                  </>
                ) : (
                  <>
                    <Lock className="h-3 w-3" />
                    Privado
                  </>
                )}
              </Badge>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-2 sm:justify-end">
            <div className="flex items-center rounded-lg border bg-card p-0.5 shadow-2xs">
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="h-8 w-8"
                onClick={goToPreviousWeek}
                aria-label="Semana anterior"
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="sm"
                className="h-8 px-2.5 text-xs font-medium"
                onClick={goToCurrentWeek}
              >
                Hoy
              </Button>
              <Button
                type="button"
                variant="ghost"
                size="icon-sm"
                className="h-8 w-8"
                onClick={goToNextWeek}
                aria-label="Semana siguiente"
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>

            <span className="tabular-nums text-xs font-medium text-muted-foreground sm:text-sm">
              {formatWeekRangeLabel(weekStart)}
            </span>

            {selectedCalendar && (
              <Button
                type="button"
                size="sm"
                onClick={() =>
                  handleOpenAddMeal(formatUtcDate(new Date()), "LUNCH")
                }
                className="h-9 gap-1.5"
              >
                <Plus className="h-4 w-4" />
                <span>Agregar comida</span>
              </Button>
            )}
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
              <CardTitle>Aún no tienes un calendario de comidas</CardTitle>
              <CardDescription>
                Crea un calendario privado o compartido con tu familia para
                empezar a organizar tu semana.
              </CardDescription>
            </CardHeader>
            <CardContent className="flex justify-center pb-8">
              <Button
                onClick={() => setCreateCalendarOpen(true)}
                className="gap-1.5"
              >
                <Plus className="h-4 w-4" />
                Crear tu primer calendario
              </Button>
            </CardContent>
          </Card>
        )}
      </div>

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
            <DialogTitle>Crear grupo familiar</DialogTitle>
            <DialogDescription>
              Los grupos familiares permiten compartir calendarios de comidas
              mientras mantienes tus elementos personales en privado.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleCreateHousehold} className="space-y-4">
            {householdError && (
              <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
                {householdError}
              </div>
            )}
            <div className="space-y-1.5">
              <Label htmlFor="household-name">Nombre del grupo familiar</Label>
              <Input
                id="household-name"
                placeholder="Ej. Casa Familiar"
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
                Cancelar
              </Button>
              <Button type="submit" disabled={householdSubmitting}>
                {householdSubmitting && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                Crear
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>
    </AppShell>
  );
}
