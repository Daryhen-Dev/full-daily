import { z } from "zod";
import { isValidIsoDate } from "@/modules/meals/week-utils";

export const mealTypeSchema = z.enum(["BREAKFAST", "LUNCH", "SNACK", "DINNER"]);
export const visibilitySchema = z.enum(["PRIVATE", "HOUSEHOLD"]);

export const isoDateSchema = z
  .string()
  .refine(isValidIsoDate, "La fecha debe tener un formato válido (AAAA-MM-DD)");

export const createCalendarSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "El nombre del calendario debe tener al menos 2 caracteres")
      .max(100, "El nombre del calendario es demasiado largo"),
    visibility: visibilitySchema.default("PRIVATE"),
    householdId: z.string().uuid("ID de grupo familiar inválido").nullable().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.visibility === "HOUSEHOLD" && !data.householdId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["householdId"],
        message: "Selecciona un grupo familiar para un calendario compartido",
      });
    }
    if (data.visibility === "PRIVATE" && data.householdId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["householdId"],
        message: "Los calendarios privados no pueden pertenecer a un grupo familiar",
      });
    }
  });

export const createMealEntrySchema = z
  .object({
    date: isoDateSchema,
    mealType: mealTypeSchema,
    customTitle: z
      .string()
      .trim()
      .max(140, "El nombre de la comida es demasiado largo")
      .nullable()
      .optional(),
    recipeId: z.string().uuid("ID de receta inválido").nullable().optional(),
    notes: z
      .string()
      .trim()
      .max(500, "Las notas son demasiado largas")
      .nullable()
      .optional(),
    assignedCookId: z.string().uuid("ID de usuario inválido").nullable().optional(),
  })
  .superRefine((data, ctx) => {
    const hasTitle = Boolean(data.customTitle && data.customTitle.length > 0);
    const hasRecipe = Boolean(data.recipeId);
    if (!hasTitle && !hasRecipe) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["customTitle"],
        message: "Ingresa el nombre de la comida o selecciona una receta",
      });
    }
  });

export const updateMealEntrySchema = z
  .object({
    date: isoDateSchema.optional(),
    mealType: mealTypeSchema.optional(),
    customTitle: z
      .string()
      .trim()
      .max(140, "El nombre de la comida es demasiado largo")
      .nullable()
      .optional(),
    recipeId: z.string().uuid("ID de receta inválido").nullable().optional(),
    notes: z
      .string()
      .trim()
      .max(500, "Las notas son demasiado largas")
      .nullable()
      .optional(),
    assignedCookId: z.string().uuid("ID de usuario inválido").nullable().optional(),
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    "Debe proporcionarse al menos un campo para actualizar"
  );

export type MealTypeValue = z.infer<typeof mealTypeSchema>;
export type CreateCalendarInput = z.infer<typeof createCalendarSchema>;
export type CreateMealEntryInput = z.infer<typeof createMealEntrySchema>;
export type UpdateMealEntryInput = z.infer<typeof updateMealEntrySchema>;
