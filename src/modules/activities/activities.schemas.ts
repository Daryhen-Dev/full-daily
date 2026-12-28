import { z } from "zod";
import { visibilitySchema } from "@/modules/meals/meals.schemas";

export const activityStatusSchema = z.enum(["TODO", "IN_PROGRESS", "DONE"]);
export const activityPrioritySchema = z.enum(["LOW", "MEDIUM", "HIGH"]);

const hexColorSchema = z
  .string()
  .trim()
  .regex(/^#[0-9A-Fa-f]{6}$/, "Selecciona un color válido en formato hexadecimal");

const requiredIsoDateTimeSchema = z
  .string()
  .trim()
  .min(1, "La fecha y hora son obligatorias")
  .refine(
    (value) => !Number.isNaN(Date.parse(value)),
    "Ingresa una fecha y hora válidas"
  );

export const createActivityListSchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "El nombre de la lista debe tener al menos 2 caracteres")
      .max(100, "El nombre de la lista es demasiado largo"),
    color: hexColorSchema.default("#C4552D"),
    visibility: visibilitySchema.default("PRIVATE"),
    householdId: z
      .string()
      .uuid("ID de grupo familiar inválido")
      .nullable()
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (data.visibility === "HOUSEHOLD" && !data.householdId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["householdId"],
        message: "Selecciona un grupo familiar para una lista compartida",
      });
    }
    if (data.visibility === "PRIVATE" && data.householdId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["householdId"],
        message: "Las listas privadas no pueden pertenecer a un grupo familiar",
      });
    }
  });

export const createActivityCategorySchema = z
  .object({
    name: z
      .string()
      .trim()
      .min(2, "El nombre de la categoría debe tener al menos 2 caracteres")
      .max(60, "El nombre de la categoría es demasiado largo"),
    color: hexColorSchema.default("#1D6FA5"),
    visibility: visibilitySchema.default("PRIVATE"),
    householdId: z
      .string()
      .uuid("ID de grupo familiar inválido")
      .nullable()
      .optional(),
  })
  .superRefine((data, ctx) => {
    if (data.visibility === "HOUSEHOLD" && !data.householdId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["householdId"],
        message: "Selecciona un grupo familiar para una categoría compartida",
      });
    }
    if (data.visibility === "PRIVATE" && data.householdId) {
      ctx.addIssue({
        code: z.ZodIssueCode.custom,
        path: ["householdId"],
        message:
          "Las categorías privadas no pueden pertenecer a un grupo familiar",
      });
    }
  });

export const createActivitySchema = z.object({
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
    .nullable()
    .optional(),
  status: activityStatusSchema.default("TODO"),
  priority: activityPrioritySchema,
  scheduledAt: requiredIsoDateTimeSchema,
  assignedToId: z
    .string()
    .uuid("ID de usuario inválido")
    .nullable()
    .optional(),
});

export const updateActivitySchema = z
  .object({
    listId: z.string().uuid("Selecciona una lista válida").optional(),
    categoryId: z.string().uuid("Selecciona una categoría válida").optional(),
    title: z
      .string()
      .trim()
      .min(2, "El título debe tener al menos 2 caracteres")
      .max(140, "El título es demasiado largo")
      .optional(),
    description: z
      .string()
      .trim()
      .max(600, "La descripción es demasiado larga")
      .nullable()
      .optional(),
    status: activityStatusSchema.optional(),
    priority: activityPrioritySchema.optional(),
    scheduledAt: requiredIsoDateTimeSchema.optional(),
    assignedToId: z
      .string()
      .uuid("ID de usuario inválido")
      .nullable()
      .optional(),
  })
  .refine(
    (data) => Object.keys(data).length > 0,
    "Debe proporcionarse al menos un campo para actualizar"
  );

export type ActivityStatusValue = z.infer<typeof activityStatusSchema>;
export type ActivityPriorityValue = z.infer<typeof activityPrioritySchema>;
export type CreateActivityListInput = z.infer<typeof createActivityListSchema>;
export type CreateActivityCategoryInput = z.infer<
  typeof createActivityCategorySchema
>;
export type CreateActivityInput = z.infer<typeof createActivitySchema>;
export type UpdateActivityInput = z.infer<typeof updateActivitySchema>;
