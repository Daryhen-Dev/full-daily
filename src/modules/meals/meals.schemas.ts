import { z } from "zod";
import { isValidIsoDate } from "@/modules/meals/week-utils";

export const mealTypeSchema = z.enum(["BREAKFAST", "LUNCH", "SNACK", "DINNER"]);
export const visibilitySchema = z.enum(["PRIVATE", "HOUSEHOLD"]);

export const isoDateSchema = z
  .string()
  .refine(isValidIsoDate, "Date must be a valid YYYY-MM-DD value");

export const createCalendarSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "Calendar name must be at least 2 characters")
      .max(100, "Calendar name is too long"),
    visibility: visibilitySchema.default("PRIVATE"),
    householdId: z.string().uuid("Invalid household ID").nullable().optional(),
  })
  .superRefine((data, ctx) => {
    if (data.visibility === "HOUSEHOLD" && !data.householdId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["householdId"],
        message: "Household is required for a shared household calendar",
      });
    }
    if (data.visibility === "PRIVATE" && data.householdId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["householdId"],
        message: "Private calendars cannot belong to a household",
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
      .max(140, "Meal title is too long")
      .nullable()
      .optional(),
    recipeId: z.string().uuid("Invalid recipe ID").nullable().optional(),
    notes: z
      .string()
      .trim()
      .max(500, "Notes are too long")
      .nullable()
      .optional(),
    assignedCookId: z.string().uuid("Invalid user ID").nullable().optional(),
  })
  .superRefine((data, ctx) => {
    const hasTitle = Boolean(data.customTitle && data.customTitle.length > 0);
    const hasRecipe = Boolean(data.recipeId);
    if (!hasTitle && !hasRecipe) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["customTitle"],
        message: "Provide a meal title or select a recipe",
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
      .max(140, "Meal title is too long")
      .nullable()
      .optional(),
    recipeId: z.string().uuid("Invalid recipe ID").nullable().optional(),
    notes: z
      .string()
      .trim()
      .max(500, "Notes are too long")
      .nullable()
      .optional(),
    assignedCookId: z.string().uuid("Invalid user ID").nullable().optional(),
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    "At least one field must be provided for update"
  );

export type MealTypeValue = z.infer<typeof mealTypeSchema>;
export type CreateCalendarInput = z.infer<typeof createCalendarSchema>;
export type CreateMealEntryInput = z.infer<typeof createMealEntrySchema>;
export type UpdateMealEntryInput = z.infer<typeof updateMealEntrySchema>;
