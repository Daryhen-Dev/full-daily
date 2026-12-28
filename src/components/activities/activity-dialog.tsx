"use client";

import { useEffect, useMemo, useState } from "react";
import { useForm, useWatch } from "react-hook-form";
import { zodResolver } from "@hookform/resolvers/zod";
import { z } from "zod";
import { Loader2, Trash2 } from "lucide-react";
import {
  activityPrioritySchema,
  activityStatusSchema,
  type ActivityPriorityValue,
  type ActivityStatusValue,
} from "@/modules/activities/activities.schemas";
import type {
  ActivityCategorySummary,
  ActivityItem,
  ActivityListSummary,
} from "@/stores/activities-store";
import type {
  HouseholdSummary,
  SessionUser,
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

const activityFormSchema = z.object({
  listId: z.string().uuid("Selecciona una lista obligatoria"),
  categoryId: z.string().uuid("Selecciona una categoría obligatoria"),
  title: z
    .string()
    .trim()
    .min(2, "El título debe tener al menos 2 caracteres")
    .max(140, "El título es demasiado largo"),
  description: z
    .string()
    .trim()
    .max(600, "La descripción es demasiado larga")
    .optional(),
  priority: activityPrioritySchema,
  status: activityStatusSchema,
  scheduledAt: z
    .string()
    .trim()
    .min(1, "La fecha y hora son obligatorias")
    .refine(
      (value) => !Number.isNaN(Date.parse(value)),
      "Ingresa una fecha y hora válidas"
    ),
  assignedToId: z.string().optional(),
});

type ActivityFormValues = z.infer<typeof activityFormSchema>;

export interface ActivityDialogSubmitPayload {
  listId: string;
  categoryId: string;
  title: string;
  description: string | null;
  priority: ActivityPriorityValue;
  status: ActivityStatusValue;
  scheduledAt: string;
  assignedToId: string | null;
}

const PRIORITY_OPTIONS: {
  value: ActivityPriorityValue;
  label: string;
  activeClass: string;
}[] = [
  {
    value: "LOW",
    label: "Baja",
    activeClass:
      "border-emerald-600/40 bg-emerald-600/12 text-emerald-700 dark:text-emerald-300",
  },
  {
    value: "MEDIUM",
    label: "Media",
    activeClass:
      "border-amber-600/40 bg-amber-500/15 text-amber-800 dark:text-amber-300",
  },
  {
    value: "HIGH",
    label: "Alta",
    activeClass:
      "border-destructive/50 bg-destructive/12 text-destructive",
  },
];

const STATUS_OPTIONS: { value: ActivityStatusValue; label: string }[] = [
  { value: "TODO", label: "Pendiente" },
  { value: "IN_PROGRESS", label: "En progreso" },
  { value: "DONE", label: "Completada" },
];

function toDateTimeLocalString(date: Date): string {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hours = String(date.getHours()).padStart(2, "0");
  const minutes = String(date.getMinutes()).padStart(2, "0");
  return `${year}-${month}-${day}T${hours}:${minutes}`;
}

function defaultNextHourLocal(): string {
  const next = new Date();
  next.setMinutes(0, 0, 0);
  next.setHours(next.getHours() + 1);
  return toDateTimeLocalString(next);
}

interface ActivityDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  lists: ActivityListSummary[];
  categories: ActivityCategorySummary[];
  households: HouseholdSummary[];
  currentUser: SessionUser;
  defaultListId: string | null;
  editingActivity: ActivityItem | null;
  onSave: (
    payload: ActivityDialogSubmitPayload,
    editingId?: string
  ) => Promise<void>;
  onDelete?: (activityId: string) => Promise<void>;
}

export function ActivityDialog({
  open,
  onOpenChange,
  lists,
  categories,
  households,
  currentUser,
  defaultListId,
  editingActivity,
  onSave,
  onDelete,
}: ActivityDialogProps) {
  const [serverError, setServerError] = useState<string | null>(null);
  const [isDeleting, setIsDeleting] = useState(false);

  const {
    register,
    handleSubmit,
    control,
    setValue,
    reset,
    formState: { errors, isSubmitting },
  } = useForm<ActivityFormValues>({
    resolver: zodResolver(activityFormSchema),
    defaultValues: {
      listId: defaultListId ?? lists[0]?.id ?? "",
      categoryId: categories[0]?.id ?? "",
      title: "",
      description: "",
      priority: "MEDIUM",
      status: "TODO",
      scheduledAt: defaultNextHourLocal(),
      assignedToId: "",
    },
  });

  const watchedListId = useWatch({ control, name: "listId" });
  const watchedPriority = useWatch({ control, name: "priority" });

  useEffect(() => {
    if (!open) return;
    if (editingActivity) {
      reset({
        listId: editingActivity.listId,
        categoryId: editingActivity.categoryId,
        title: editingActivity.title,
        description: editingActivity.description ?? "",
        priority: editingActivity.priority,
        status: editingActivity.status,
        scheduledAt: toDateTimeLocalString(
          new Date(editingActivity.scheduledAt)
        ),
        assignedToId: editingActivity.assignedToId ?? "",
      });
    } else {
      reset({
        listId: defaultListId ?? lists[0]?.id ?? "",
        categoryId: categories[0]?.id ?? "",
        title: "",
        description: "",
        priority: "MEDIUM",
        status: "TODO",
        scheduledAt: defaultNextHourLocal(),
        assignedToId: "",
      });
    }
  }, [open, editingActivity, defaultListId, lists, categories, reset]);

  const availableAssignees = useMemo(() => {
    const selectedList = lists.find((l) => l.id === watchedListId);
    if (selectedList?.visibility === "HOUSEHOLD" && selectedList.householdId) {
      const hh = households.find((h) => h.id === selectedList.householdId);
      if (hh) {
        return hh.members.map((m) => ({
          id: m.userId,
          label: m.displayName,
        }));
      }
    }
    return [{ id: currentUser.id, label: `${currentUser.displayName} (yo)` }];
  }, [watchedListId, lists, households, currentUser]);

  const handleOpenChange = (nextOpen: boolean) => {
    if (!nextOpen) {
      setServerError(null);
    }
    onOpenChange(nextOpen);
  };

  const onSubmit = async (values: ActivityFormValues) => {
    setServerError(null);
    try {
      const parsedDate = new Date(values.scheduledAt);
      if (Number.isNaN(parsedDate.getTime())) {
        setServerError("Ingresa una fecha y hora válidas");
        return;
      }

      const validAssignee = availableAssignees.some(
        (a) => a.id === values.assignedToId
      )
        ? values.assignedToId || null
        : null;

      await onSave(
        {
          listId: values.listId,
          categoryId: values.categoryId,
          title: values.title.trim(),
          description: values.description?.trim()
            ? values.description.trim()
            : null,
          priority: values.priority,
          status: values.status,
          scheduledAt: parsedDate.toISOString(),
          assignedToId: validAssignee,
        },
        editingActivity?.id
      );
      handleOpenChange(false);
    } catch (err) {
      setServerError(
        err instanceof Error ? err.message : "No se pudo guardar la actividad"
      );
    }
  };

  const handleDelete = async () => {
    if (!editingActivity || !onDelete) return;
    setIsDeleting(true);
    setServerError(null);
    try {
      await onDelete(editingActivity.id);
      handleOpenChange(false);
    } catch (err) {
      setServerError(
        err instanceof Error ? err.message : "No se pudo eliminar la actividad"
      );
    } finally {
      setIsDeleting(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={handleOpenChange}>
      <DialogContent className="sm:max-w-lg max-h-[90vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>
            {editingActivity ? "Editar actividad" : "Nueva actividad"}
          </DialogTitle>
          <DialogDescription>
            Completa la lista, categoría, prioridad y fecha con hora de tu
            actividad.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit(onSubmit)} className="space-y-4">
          {serverError && (
            <div className="rounded-md border border-destructive/30 bg-destructive/10 px-3 py-2 text-xs text-destructive">
              {serverError}
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="act-title">Título *</Label>
            <Input
              id="act-title"
              placeholder="Ej. Entrenar 45 minutos"
              {...register("title")}
            />
            {errors.title && (
              <p className="text-xs text-destructive">{errors.title.message}</p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="act-list">Lista *</Label>
              <select
                id="act-list"
                {...register("listId")}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {lists.length === 0 && (
                  <option value="">Sin listas disponibles</option>
                )}
                {lists.map((list) => (
                  <option key={list.id} value={list.id}>
                    {list.name}
                    {list.visibility === "HOUSEHOLD" ? " (Familia)" : ""}
                  </option>
                ))}
              </select>
              {errors.listId && (
                <p className="text-xs text-destructive">
                  {errors.listId.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="act-category">Categoría *</Label>
              <select
                id="act-category"
                {...register("categoryId")}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {categories.length === 0 && (
                  <option value="">Sin categorías disponibles</option>
                )}
                {categories.map((cat) => (
                  <option key={cat.id} value={cat.id}>
                    {cat.name}
                  </option>
                ))}
              </select>
              {errors.categoryId && (
                <p className="text-xs text-destructive">
                  {errors.categoryId.message}
                </p>
              )}
            </div>
          </div>

          <div className="space-y-1.5">
            <Label>Prioridad *</Label>
            <div
              role="group"
              aria-label="Seleccionar prioridad"
              className="grid grid-cols-3 gap-2"
            >
              {PRIORITY_OPTIONS.map((opt) => {
                const isSelected = watchedPriority === opt.value;
                return (
                  <button
                    key={opt.value}
                    type="button"
                    aria-pressed={isSelected}
                    onClick={() =>
                      setValue("priority", opt.value, { shouldValidate: true })
                    }
                    className={`flex h-9 items-center justify-center rounded-md border text-xs font-medium transition-colors ${
                      isSelected
                        ? opt.activeClass
                        : "border-input bg-background text-muted-foreground hover:bg-muted/60 hover:text-foreground"
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
            {errors.priority && (
              <p className="text-xs text-destructive">
                {errors.priority.message}
              </p>
            )}
          </div>

          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
            <div className="space-y-1.5">
              <Label htmlFor="act-scheduled">Fecha y hora *</Label>
              <Input
                id="act-scheduled"
                type="datetime-local"
                className="tabular-nums"
                {...register("scheduledAt")}
              />
              {errors.scheduledAt && (
                <p className="text-xs text-destructive">
                  {errors.scheduledAt.message}
                </p>
              )}
            </div>

            <div className="space-y-1.5">
              <Label htmlFor="act-assignee">Responsable (opcional)</Label>
              <select
                id="act-assignee"
                {...register("assignedToId")}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                <option value="">Sin asignar</option>
                {availableAssignees.map((person) => (
                  <option key={person.id} value={person.id}>
                    {person.label}
                  </option>
                ))}
              </select>
            </div>
          </div>

          {editingActivity && (
            <div className="space-y-1.5">
              <Label htmlFor="act-status">Estado</Label>
              <select
                id="act-status"
                {...register("status")}
                className="flex h-9 w-full rounded-md border border-input bg-background px-3 py-1 text-sm shadow-xs focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring"
              >
                {STATUS_OPTIONS.map((opt) => (
                  <option key={opt.value} value={opt.value}>
                    {opt.label}
                  </option>
                ))}
              </select>
            </div>
          )}

          <div className="space-y-1.5">
            <Label htmlFor="act-description">Notas o detalles (opcional)</Label>
            <Textarea
              id="act-description"
              rows={2}
              placeholder="Agrega detalles o recordatorios adicionales..."
              {...register("description")}
            />
            {errors.description && (
              <p className="text-xs text-destructive">
                {errors.description.message}
              </p>
            )}
          </div>

          <DialogFooter className="flex flex-col-reverse gap-2 pt-2 sm:flex-row sm:justify-between">
            {editingActivity && onDelete ? (
              <Button
                type="button"
                variant="destructive"
                size="sm"
                onClick={handleDelete}
                disabled={isDeleting || isSubmitting}
                className="w-full sm:w-auto"
              >
                {isDeleting ? (
                  <Loader2 className="mr-1.5 h-4 w-4 animate-spin" />
                ) : (
                  <Trash2 className="mr-1.5 h-4 w-4" />
                )}
                Eliminar
              </Button>
            ) : (
              <span />
            )}

            <div className="flex flex-col-reverse gap-2 sm:flex-row">
              <Button
                type="button"
                variant="outline"
                onClick={() => handleOpenChange(false)}
              >
                Cancelar
              </Button>
              <Button
                type="submit"
                disabled={
                  isSubmitting || lists.length === 0 || categories.length === 0
                }
              >
                {isSubmitting && (
                  <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                )}
                {editingActivity ? "Guardar cambios" : "Crear actividad"}
              </Button>
            </div>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
