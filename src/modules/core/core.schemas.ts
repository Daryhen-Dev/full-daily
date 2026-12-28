import { z } from "zod";

export const registerSchema = z.object({
  email: z.string().trim().email("Valid email is required").toLowerCase(),
  password: z
    .string()
    .min(8, "Password must be at least 8 characters")
    .max(128, "Password is too long"),
  displayName: z
    .string()
    .trim()
    .min(2, "Display name must be at least 2 characters")
    .max(80, "Display name is too long"),
  deviceName: z.string().trim().max(100).optional(),
});

export const loginSchema = z.object({
  email: z.string().trim().email("Valid email is required").toLowerCase(),
  password: z.string().min(1, "Password is required"),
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
    .min(2, "Household name must be at least 2 characters")
    .max(100, "Household name is too long"),
});

export const addHouseholdMemberSchema = z.object({
  email: z.string().trim().email("Valid email is required").toLowerCase(),
  role: z.enum(["ADMIN", "MEMBER"]).default("MEMBER"),
});

export type RegisterInput = z.infer<typeof registerSchema>;
export type LoginInput = z.infer<typeof loginSchema>;
export type CreateHouseholdInput = z.infer<typeof createHouseholdSchema>;
export type AddHouseholdMemberInput = z.infer<typeof addHouseholdMemberSchema>;
