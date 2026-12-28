import { z } from "zod";

export const registerSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Ingresa un correo electrónico válido")
    .toLowerCase(),
  password: z
    .string()
    .min(8, "La contraseña debe tener al menos 8 caracteres")
    .max(128, "La contraseña es demasiado larga"),
  displayName: z
    .string()
    .trim()
    .min(2, "El nombre debe tener al menos 2 caracteres")
    .max(80, "El nombre es demasiado largo"),
  deviceName: z.string().trim().max(100).optional(),
});

export const loginSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Ingresa un correo electrónico válido")
    .toLowerCase(),
  password: z.string().min(1, "La contraseña es requerida"),
  deviceName: z.string().trim().max(100).optional(),
});

export const refreshSchema = z.object({
  refreshToken: z.string().min(1).optional(),
  deviceName: z.string().trim().max(100).optional(),
});

export const createHouseholdSchema = z.object({
  name: z
    .string()
    .trim()
    .min(2, "El nombre del grupo debe tener al menos 2 caracteres")
    .max(100, "El nombre del grupo es demasiado largo"),
});

export const addHouseholdMemberSchema = z.object({
  email: z
    .string()
    .trim()
    .email("Ingresa un correo electrónico válido")
    .toLowerCase(),
  role: z.enum(["ADMIN", "MEMBER"]).default("MEMBER"),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type CreateHouseholdInput = z.infer<typeof createHouseholdSchema>;
export type AddHouseholdMemberInput = z.infer<typeof addHouseholdMemberSchema>;
