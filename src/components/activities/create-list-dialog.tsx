"use client";

import { useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2 } from "lucide-react";
import {
  createActivityListSchema,
  type CreateActivityListInput,
} from "@/modules/activities/activities.schemas";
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

const COLOR_OPTIONS = [
  "#C4552D",
  "#1D6FA5",
  "#26734D",
  "#B86E14",
  "#BE3A56",
  "#82388F",
  "#147A7A",
  "#334155",
];

interface CreateListDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  households: HouseholdSummary[];
  onSubmitList: (input: CreateActivityListInput) => Promise<void>;
}

export function CreateActivityListDialog({
  open,
  onOpenChange,
  households,
  onSubmitList,
}: CreateListDialogProps) {
  const [serverError, setServerError] = useState<string | null>(null);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<
    z.input<typeof createActivityListSchema>,
    unknown,
    CreateActivityListInput
  >({
    resolver: zodResolver(createActivityListSchema),
    defaultValues: {
      name: "",
      color: "#C4552D",
      visibility: "PRIVATE",
      householdId: null,
    },
  });

  const visibility = useWatch({ control, name: "visibility" });
  const selectedColor = useWatch({ control, name: "color" });

  const handleVisibilityChange = (nextVisibility: "PRIVATE" | "HOUSEHOLD") => {
    setValue("visibility", nextVisibility, { shouldValidate: true });
    if (nextVisibility === "PRIVATE") {
      setValue("householdId", null, { shouldValidate: true });
    } else if (households[0]) {
      setValue("householdId", households[0].id, { shouldValidate: true });
    }
  };

  const onSubmit = async (values: CreateActivityListInput) => {
    setServerError(null);
    try {
      await onSubmitList({
        name: values.name,
        color: values.color,
        visibility: values.visibility,
        householdId:
          values.visibility === "HOUSEHOLD" ? values.householdId : null,
      });
      reset();
      onOpenChange(false);
    } catch (err) {
      setServerError(
        err instanceof Error ? err.message : "No se pudo crear la lista"
      );
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Nueva lista de actividades</DialogTitle>
          <DialogDescription>
            Crea una lista privada para ti o compártela con tu grupo familiar.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {serverError && (
            <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {serverError}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="list-name">Nombre de la lista</Label>
            <Input
              id="list-name"
              placeholder="Ej. Pendientes de casa"
              {...register("name")}
            />
            {errors.name && (
              <p className="text-xs text-destructive">{errors.name.message}</p>
            )}
          </div>

          <div className="space-y-1.5">
            <Label>Color</Label>
            <div className="flex flex-wrap gap-2">
              {COLOR_OPTIONS.map((hex) => (
                <button
                  key={hex}
                  type="button"
                  onClick={() =>
                    setValue("color", hex, { shouldValidate: true })
                  }
                  aria-label={`Color ${hex}`}
                  className={`h-7 w-7 rounded-full border-2 transition-transform ${
                    selectedColor === hex
                      ? "scale-110 border-foreground"
                      : "border-transparent"
                  }`}
                  style={{ backgroundColor: hex }}
                />
              ))}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="list-visibility">Visibilidad</Label>
            <select
              id="list-visibility"
              value={visibility}
              onChange={(e) =>
                handleVisibilityChange(
                  e.target.value as "PRIVATE" | "HOUSEHOLD"
                )
              }
              className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
            >
              <option value="PRIVATE">Privada (solo yo)</option>
              <option value="HOUSEHOLD" disabled={households.length === 0}>
                Compartida con grupo familiar
              </option>
            </select>
          </div>

          {visibility === "HOUSEHOLD" && households.length > 0 && (
            <div className="space-y-1.5">
              <Label htmlFor="list-household">Grupo familiar</Label>
              <select
                id="list-household"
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
              Crear lista
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
