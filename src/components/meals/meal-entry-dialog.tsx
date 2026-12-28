"use client";

import { useEffect, useState } from "react";
import { useForm } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { Loader2, Trash2 } from "lucide-react";
import {
  createMealEntrySchema,
  type CreateMealEntryInput,
  type MealTypeValue,
} from "@/modules/meals/meals.schemas";
import type {
  HouseholdMemberSummary,
  MealEntryItem,
} from "@/stores/meal-calendar-store";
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
import { Textarea } from "@/components/ui/textarea";

const MEAL_TYPE_OPTIONS: { value: MealTypeValue; label: string }[] = [
  { value: "BREAKFAST", label: "Desayuno" },
  { value: "LUNCH", label: "Almuerzo" },
  { value: "SNACK", label: "Merienda" },
  { value: "DINNER", label: "Cena" },
];

interface MealEntryDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  initialDate: string;
  initialMealType: MealTypeValue;
  editingEntry: MealEntryItem | null;
  availableCooks: HouseholdMemberSummary[];
  onSave: (values: CreateMealEntryInput, editingId?: string) => Promise<void>;
  onDelete?: (entryId: string) => Promise<void>;
}

export function MealEntryDialog({
  open,
  onOpenChange,
  initialDate,
  initialMealType,
  editingEntry,
  availableCooks,
  onSave,
  onDelete,
}: MealEntryDialogProps) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const {
    register,
    handleSubmit,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<CreateMealEntryInput>({
    resolver: zodResolver(createMealEntrySchema),
    defaultValues: {
      date: initialDate,
      mealType: initialMealType,
      customTitle: "",
      notes: "",
      assignedCookId: null,
      recipeId: null,
    },
  });

  useEffect(() => {
    if (!open) return;
    if (editingEntry) {
      reset({
        date: editingEntry.date,
        mealType: editingEntry.mealType,
        customTitle: editingEntry.customTitle ?? editingEntry.recipeTitle ?? "",
        notes: editingEntry.notes ?? "",
        assignedCookId: editingEntry.assignedCookId ?? null,
        recipeId: editingEntry.recipeId ?? null,
      });
    } else {
      reset({
        date: initialDate,
        mealType: initialMealType,
        customTitle: "",
        notes: "",
        assignedCookId: null,
        recipeId: null,
      });
    }
  }, [open, editingEntry, initialDate, initialMealType, reset]);

  const handleDialogOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setServerError(null);
    }
    onOpenChange(nextOpen);
  };

  const onSubmit = async (values: CreateMealEntryInput) => {
    setServerError(null);
    try {
      await onSave(
        {
          ...values,
          assignedCookId: values.assignedCookId || null,
          notes: values.notes || null,
        },
        editingEntry?.id
      );
      onOpenChange(false);
    } catch (err) {
      setServerError(
        err instanceof Error ? err.message : "No se pudo guardar la comida"
      );
    }
  };

  const handleDelete = async () => {
    if (!editingEntry || !onDelete) return;
    setServerError(null);
    setIsDeleting(true);
    try {
      await onDelete(editingEntry.id);
      onOpenChange(false);
    } catch (err) {
      setServerError(
        err instanceof Error ? err.message : "No se pudo eliminar la comida"
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleDialogOpenChange}>
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>
            {editingEntry ? "Editar comida" : "Programar comida"}
          </DialogTitle>
          <DialogDescription>
            Ingresa el nombre de la comida directamente. Las recetas y listas de
            compras se conectarán en la Fase 2.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {serverError && (
            <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {serverError}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="meal-title">Comida</Label>
            <Input
              id="meal-title"
              placeholder="Ej. Pollo a la plancha con ensalada"
              {...register("customTitle")}
            />
            {errors.customTitle && (
              <p className="text-xs text-destructive">
                {errors.customTitle.message}
              </p>
            )}
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="meal-date">Fecha</Label>
              <Input id="meal-date" type="date" {...register("date")} />
              {errors.date && (
                <p className="text-xs text-destructive">
                  {errors.date.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="meal-type">Turno</Label>
              <select
                id="meal-type"
                {...register("mealType")}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {MEAL_TYPE_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {availableCooks.length > 0 && (
            <div className="space-y-1.5">
              <Label htmlFor="meal-cook">Cocinero asignado (opcional)</Label>
              <select
                id="meal-cook"
                {...register("assignedCookId", {
                  setValueAs: (v) => (v === "" ? null : v),
                })}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">Sin asignar</option>
                {availableCooks.map((member) => (
                  <option key={member.userId} value={member.userId}>
                    {member.displayName}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="meal-notes">Notas (opcional)</Label>
            <Textarea
              id="meal-notes"
              rows={3}
              placeholder="Recordatorios de preparación, acompañamientos o sobrantes..."
              {...register("notes")}
            />
            {errors.notes && (
              <p className="text-xs text-destructive">{errors.notes.message}</p>
            )}
          </div>

          <DialogFooter className="flex flex-row items-center justify-between gap-2 pt-2">
            {editingEntry && onDelete ? (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={handleDelete}
                disabled={isDeleting || isSubmitting}
              >
                {isDeleting ? (
                  <Loader2 className="mr-1.5 h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Trash2 className="mr-1.5 h-3.5 w-3.5" />
                )}
                Eliminar
              </Button>
            ) : (
              <span />
            )}

            <div className="flex items-center gap-2">
              <Button
                type="button"
                variant="outline"
                onClick={() => onOpenChange(false)}
              >
                Cancelar
              </Button>
              <Button type="submit" disabled={isSubmitting || isDeleting}>
                {isSubmitting && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                {editingEntry ? "Guardar cambios" : "Agregar comida"}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
