import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import crypto from "node:crypto";
import { prisma } from "@/shared/lib/prisma";
import {
  addHouseholdMember,
  createHousehold,
  registerUser,
} from "@/modules/core/core.service";
import {
  createCalendarSchema,
  createMealEntrySchema,
} from "@/modules/meals/meals.schemas";
import {
  createMealCalendar,
  createMealEntry,
  deleteMealEntry,
  listUserCalendars,
  listWeekMealEntries,
  updateMealEntry,
} from "@/modules/meals/meals.service";
import {
  addDaysIsoDate,
  getWeekDates,
  isValidIsoDate,
} from "@/modules/meals/week-utils";

const runId = crypto.randomUUID().slice(0, 8);
const createdUserIds: string[] = [];
const createdHouseholdIds: string[] = [];

describe("meals schemas & week utils", () => {
  it("validates strict ISO dates and computes 7-day Monday-Sunday windows", () => {
    expect(isValidIsoDate("2026-12-28")).toBe(true);
    expect(isValidIsoDate("2026-02-30")).toBe(false);
    expect(isValidIsoDate("28-12-2026")).toBe(false);

    const days = getWeekDates("2026-12-28");
    expect(days).toHaveLength(7);
    expect(days[0]).toBe("2026-12-28");
    expect(days[6]).toBe("2027-01-03");
    expect(addDaysIsoDate("2026-12-28", -7)).toBe("2026-12-21");
  });

  it("enforces title-or-recipe invariant on createMealEntrySchema", () => {
    const invalid = createMealEntrySchema.safeParse({
      date: "2026-12-28",
      mealType: "LUNCH",
      customTitle: "   ",
      recipeId: null,
    });
    expect(invalid.success).toBe(false);

    const validFreeText = createMealEntrySchema.safeParse({
      date: "2026-12-28",
      mealType: "DINNER",
      customTitle: "Homemade Pasta",
    });
    expect(validFreeText.success).toBe(true);
  });

  it("enforces householdId consistency on createCalendarSchema", () => {
    const missingHousehold = createCalendarSchema.safeParse({
      name: "Shared Menu",
      visibility: "HOUSEHOLD",
      householdId: null,
    });
    expect(missingHousehold.success).toBe(false);

    const privateWithHousehold = createCalendarSchema.safeParse({
      name: "Private Menu",
      visibility: "PRIVATE",
      householdId: crypto.randomUUID(),
    });
    expect(privateWithHousehold.success).toBe(false);
  });
});

describe("meals authorization & weekly calendar CRUD", () => {
  let ownerId = "";
  let familyMemberId = "";
  let outsiderId = "";
  let householdId = "";

  beforeAll(async () => {
    const owner = await registerUser({
      email: `meals-owner-${runId}@fulldaily.local`,
      password: "Password123!",
      displayName: "Meals Owner",
    });
    ownerId = owner.user.id;
    createdUserIds.push(ownerId);

    const member = await registerUser({
      email: `meals-member-${runId}@fulldaily.local`,
      password: "Password123!",
      displayName: "Meals Family",
    });
    familyMemberId = member.user.id;
    createdUserIds.push(familyMemberId);

    const outsider = await registerUser({
      email: `meals-outsider-${runId}@fulldaily.local`,
      password: "Password123!",
      displayName: "Meals Outsider",
    });
    outsiderId = outsider.user.id;
    createdUserIds.push(outsiderId);

    const household = await createHousehold(ownerId, {
      name: `Meals Family ${runId}`,
    });
    householdId = household.id;
    createdHouseholdIds.push(householdId);

    await addHouseholdMember(ownerId, householdId, {
      email: `meals-member-${runId}@fulldaily.local`,
      role: "MEMBER",
    });
  });

  afterAll(async () => {
    if (createdUserIds.length > 0) {
      await prisma.mealEntry.deleteMany({
        where: { createdById: { in: createdUserIds } },
      });
      await prisma.mealCalendar.deleteMany({
        where: { ownerUserId: { in: createdUserIds } },
      });
    }
    if (createdHouseholdIds.length > 0) {
      await prisma.household.deleteMany({
        where: { id: { in: createdHouseholdIds } },
      });
    }
    if (createdUserIds.length > 0) {
      await prisma.user.deleteMany({
        where: { id: { in: createdUserIds } },
      });
    }
  });

  it("isolates PRIVATE calendars from other household members", async () => {
    const privateCal = await createMealCalendar(ownerId, {
      name: "Owner Secret Diet",
      visibility: "PRIVATE",
      householdId: null,
    });

    await createMealEntry(ownerId, privateCal.id, {
      date: "2026-12-28",
      mealType: "BREAKFAST",
      customTitle: "Greek Yogurt",
    });

    // Family member must NOT read or create entries in owner's PRIVATE calendar
    await expect(
      listWeekMealEntries(familyMemberId, privateCal.id, "2026-12-28")
    ).rejects.toThrow("do not have access");

    await expect(
      createMealEntry(familyMemberId, privateCal.id, {
        date: "2026-12-28",
        mealType: "LUNCH",
        customTitle: "Unauthorized Entry",
      })
    ).rejects.toThrow("do not have access");
  });

  it("allows HOUSEHOLD members to collaborate on shared calendars while blocking outsiders", async () => {
    // Outsider cannot create a calendar in someone else's household
    await expect(
      createMealCalendar(outsiderId, {
        name: "Hijack Calendar",
        visibility: "HOUSEHOLD",
        householdId,
      })
    ).rejects.toThrow("must belong to the household");

    const sharedCal = await createMealCalendar(ownerId, {
      name: "Family Weekly Menu",
      visibility: "HOUSEHOLD",
      householdId,
    });

    // Family member sees the shared calendar
    const memberCalendars = await listUserCalendars(familyMemberId);
    expect(memberCalendars.some((c) => c.id === sharedCal.id)).toBe(true);

    // Family member creates, updates, and deletes entries in shared calendar
    const created = await createMealEntry(familyMemberId, sharedCal.id, {
      date: "2026-12-29",
      mealType: "DINNER",
      customTitle: "Roast Chicken",
      notes: "With roasted potatoes",
      assignedCookId: ownerId,
    });
    expect(created.customTitle).toBe("Roast Chicken");
    expect(created.assignedCookId).toBe(ownerId);

    const weekEntries = await listWeekMealEntries(
      ownerId,
      sharedCal.id,
      "2026-12-28"
    );
    expect(weekEntries.some((e) => e.id === created.id)).toBe(true);

    const updated = await updateMealEntry(ownerId, created.id, {
      customTitle: "Herb Roast Chicken",
    });
    expect(updated.customTitle).toBe("Herb Roast Chicken");

    // Outsider cannot read or delete
    await expect(
      listWeekMealEntries(outsiderId, sharedCal.id, "2026-12-28")
    ).rejects.toThrow("do not have access");

    await expect(deleteMealEntry(outsiderId, created.id)).rejects.toThrow(
      "do not have access"
    );

    const deleted = await deleteMealEntry(familyMemberId, created.id);
    expect(deleted.deleted).toBe(true);
  });

  it("blocks cross-tenant private recipeId attachment on meal entries", async () => {
    const privateRecipe = await prisma.recipe.create({
      data: {
        ownerUserId: outsiderId,
        visibility: "PRIVATE",
        title: "Outsider Secret Sauce",
      },
    });

    const ownerCal = await createMealCalendar(ownerId, {
      name: "Owner Recipe Check Calendar",
      visibility: "PRIVATE",
      householdId: null,
    });

    await expect(
      createMealEntry(ownerId, ownerCal.id, {
        date: "2026-12-30",
        mealType: "DINNER",
        recipeId: privateRecipe.id,
      })
    ).rejects.toThrow("do not have access to this recipe");

    await expect(
      createMealEntry(ownerId, ownerCal.id, {
        date: "2026-12-30",
        mealType: "DINNER",
        recipeId: crypto.randomUUID(),
      })
    ).rejects.toThrow("Recipe not found");

    await prisma.recipe.delete({ where: { id: privateRecipe.id } });
  });
});
