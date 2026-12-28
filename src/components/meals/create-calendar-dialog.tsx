"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import {
  createCalendarSchema,
  type CreateCalendarInput,
} from "@/modules/meals/meals.schemas";
import type { HouseholdSummary } from "@/stores/meal-calendar-store";
import { Button } from "@/components/ui/button";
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

interface CreateCalendarDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  households: HouseholdSummary[];
  onSubmitCalendar: (input: CreateCalendarInput) => Promise<void>;
}

export function CreateCalendarDialog({
  open,
  onOpenChange,
  households,
  onSubmitCalendar,
}: CreateCalendarDialogProps) {
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<z.input<typeof createCalendarSchema>, unknown, CreateCalendarInput>({
    resolver: zodResolver(createCalendarSchema),
    defaultValues: {
      name: "",
      visibility: "PRIVATE",
      householdId: null,
    },
  });

  const visibility = useWatch({ control, name: "visibility" });

  const handleVisibilityChange = (nextVisibility: "PRIVATE" | "HOUSEHOLD") => {
    setValue("visibility", nextVisibility, { shouldValidate: true });
    if (nextVisibility === "PRIVATE") {
      setValue("householdId", null, { shouldValidate: true });
    } else if (households[0]) {
      setValue("householdId", households[0].id, { shouldValidate: true });
    }
  };

  const onSubmit = async (values: CreateCalendarInput) => {
    setServerError(null);
    try {
      await onSubmitCalendar({
        name: values.name,
        visibility: values.visibility,
        householdId:
          values.visibility === "HOUSEHOLD" ? values.householdId : null,
      });
      reset();
      onOpenChange(false);
    } catch (err) {
      setServerError(
        err instanceof Error ? err.message : "No se pudo crear el calendario"
      );
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Nuevo calendario de comidas</DialogTitle>
          <DialogDescription>
            Mantén un calendario privado o compártelo con tu grupo familiar.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {serverError && (
            <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {serverError}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="calendar-name">Nombre del calendario</Label>
            <Input
              id="calendar-name"
              placeholder="Ej. Menú familiar semanal"
              {...register("name")}
            />
            {errors.name && (
              <p className="text-xs text-destructive">{errors.name.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="calendar-visibility">Visibilidad</Label>
            <select
              id="calendar-visibility"
              value={visibility}
              onChange={(e) =>
                handleVisibilityChange(
                  e.target.value as "PRIVATE" | "HOUSEHOLD"
                )
              }
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="PRIVATE">Privado (solo yo)</option>
              <option value="HOUSEHOLD" disabled={households.length === 0}>
                Compartido con grupo familiar
              </option>
            </select>
            {households.length === 0 && (
              <p className="text-xs text-muted-foreground">
                Crea primero un grupo familiar para compartir un calendario.
              </p>
            )}
          </div>

          {visibility === "HOUSEHOLD" && households.length > 0 && (
            <div className="space-y-1.5">
              <Label htmlFor="calendar-household">Grupo familiar</Label>
              <select
                id="calendar-household"
                {...register("householdId")}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {households.map((h) => (
                  <option key={h.id} value={h.id}>
                    {h.name}
                  </option>
                ))}
              </select>
              {errors.householdId && (
                <p className="text-xs text-destructive">
                  {errors.householdId.message}
                </p>
              )}
            </div>
          )}

          <DialogFooter className="gap-2 pt-2">
            <Button
              type="button"
              variant="outline"
              onClick={() => onOpenChange(false)}
            >
              Cancelar
            </Button>
            <Button type="submit" disabled={isSubmitting}>
              {isSubmitting && (
                <Loader2 className="mr-2 h-4 w-4 animate-spin" />
              )}
              Crear calendario
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
