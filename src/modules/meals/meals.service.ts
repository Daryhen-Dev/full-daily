import { prisma } from "@/shared/lib/prisma";
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from "@/shared/lib/api/errors";
import {
  addDaysIsoDate,
  formatUtcDate,
  parseUtcDate,
} from "@/modules/meals/week-utils";
import type {
  CreateCalendarInput,
  CreateMealEntryInput,
  UpdateMealEntryInput,
} from "@/modules/meals/meals.schemas";

export async function assertCalendarAccess(userId: string, calendarId: string) {
  const calendar = await prisma.mealCalendar.findUnique({
    where: { id: calendarId },
    include: {
      household: {
        select: {
          id: true,
          name: true,
        },
      },
    },
  });

  if (!calendar) {
    throw new NotFoundError("Meal calendar not found");
  }

  if (calendar.ownerUserId === userId) {
    return calendar;
  }

  if (calendar.visibility === "HOUSEHOLD" && calendar.householdId) {
    const membership = await prisma.householdMember.findUnique({
      where: {
        householdId_userId: {
          householdId: calendar.householdId,
          userId,
        },
      },
      select: { id: true },
    });

    if (membership) {
      return calendar;
    }
  }

  throw new ForbiddenError("You do not have access to this meal calendar");
}

async function assertValidAssignedCook(
  calendar: {
    ownerUserId: string;
    visibility: string;
    householdId: string | null;
  },
  assignedCookId: string | null | undefined
) {
  if (!assignedCookId) return;

  if (assignedCookId === calendar.ownerUserId) return;

  if (calendar.visibility === "HOUSEHOLD" && calendar.householdId) {
    const membership = await prisma.householdMember.findUnique({
      where: {
        householdId_userId: {
          householdId: calendar.householdId,
          userId: assignedCookId,
        },
      },
      select: { id: true },
    });
    if (membership) return;
  }

  throw new BadRequestError(
    "Assigned cook must be the calendar owner or a household member"
  );
}

async function assertValidRecipeAccess(
  userId: string,
  calendar: {
    visibility: string;
    householdId: string | null;
  },
  recipeId: string | null | undefined
) {
  if (!recipeId) return;

  const recipe = await prisma.recipe.findUnique({
    where: { id: recipeId },
    select: {
      id: true,
      ownerUserId: true,
      visibility: true,
      householdId: true,
    },
  });

  if (!recipe) {
    throw new NotFoundError("Recipe not found");
  }

  if (recipe.ownerUserId === userId) {
    return;
  }

  if (recipe.visibility === "HOUSEHOLD" && recipe.householdId) {
    if (
      calendar.visibility === "HOUSEHOLD" &&
      calendar.householdId &&
      recipe.householdId === calendar.householdId
    ) {
      return;
    }

    const membership = await prisma.householdMember.findUnique({
      where: {
        householdId_userId: {
          householdId: recipe.householdId,
          userId,
        },
      },
      select: { id: true },
    });

    if (membership) {
      return;
    }
  }

  throw new ForbiddenError("You do not have access to this recipe");
}

export async function listUserCalendars(userId: string) {
  const memberships = await prisma.householdMember.findMany({
    where: { userId },
    select: { householdId: true },
  });
  const householdIds = memberships.map((m) => m.householdId);

  const calendars = await prisma.mealCalendar.findMany({
    where: {
      OR: [
        { ownerUserId: userId },
        ...(householdIds.length > 0
          ? [
              {
                visibility: "HOUSEHOLD" as const,
                householdId: { in: householdIds },
              },
            ]
          : []),
      ],
    },
    include: {
      household: {
        select: { id: true, name: true },
      },
      owner: {
        select: { id: true, displayName: true },
      },
    },
    orderBy: [{ visibility: "desc" }, { createdAt: "asc" }],
  });

  return calendars.map((c) => ({
    id: c.id,
    name: c.name,
    visibility: c.visibility,
    ownerUserId: c.ownerUserId,
    ownerName: c.owner.displayName,
    householdId: c.householdId,
    householdName: c.household?.name ?? null,
    createdAt: c.createdAt.toISOString(),
  }));
}

export async function createMealCalendar(
  userId: string,
  input: CreateCalendarInput
) {
  if (input.visibility === "HOUSEHOLD") {
    if (!input.householdId) {
      throw new BadRequestError("Household is required for shared calendars");
    }

    const membership = await prisma.householdMember.findUnique({
      where: {
        householdId_userId: {
          householdId: input.householdId,
          userId,
        },
      },
      select: { id: true },
    });

    if (!membership) {
      throw new ForbiddenError(
        "You must belong to the household to create a shared calendar"
      );
    }
  }

  const created = await prisma.mealCalendar.create({
    data: {
      name: input.name,
      ownerUserId: userId,
      visibility: input.visibility,
      householdId: input.visibility === "HOUSEHOLD" ? input.householdId! : null,
    },
    include: {
      household: { select: { id: true, name: true } },
      owner: { select: { id: true, displayName: true } },
    },
  });

  return {
    id: created.id,
    name: created.name,
    visibility: created.visibility,
    ownerUserId: created.ownerUserId,
    ownerName: created.owner.displayName,
    householdId: created.householdId,
    householdName: created.household?.name ?? null,
    createdAt: created.createdAt.toISOString(),
  };
}

function serializeMealEntry(entry: {
  id: string;
  calendarId: string;
  date: Date;
  mealType: string;
  customTitle: string | null;
  recipeId: string | null;
  notes: string | null;
  assignedCookId: string | null;
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
  assignedCook: { id: string; displayName: string } | null;
  recipe: { id: string; title: string } | null;
}) {
  return {
    id: entry.id,
    calendarId: entry.calendarId,
    date: formatUtcDate(entry.date),
    mealType: entry.mealType,
    customTitle: entry.customTitle,
    recipeId: entry.recipeId,
    recipeTitle: entry.recipe?.title ?? null,
    notes: entry.notes,
    assignedCookId: entry.assignedCookId,
    assignedCookName: entry.assignedCook?.displayName ?? null,
    createdById: entry.createdById,
    createdAt: entry.createdAt.toISOString(),
    updatedAt: entry.updatedAt.toISOString(),
  };
}

export async function listWeekMealEntries(
  userId: string,
  calendarId: string,
  weekStartIso: string
) {
  await assertCalendarAccess(userId, calendarId);

  const startDate = parseUtcDate(weekStartIso);
  const endDate = parseUtcDate(addDaysIsoDate(weekStartIso, 6));

  const entries = await prisma.mealEntry.findMany({
    where: {
      calendarId,
      date: {
        gte: startDate,
        lte: endDate,
      },
    },
    include: {
      assignedCook: { select: { id: true, displayName: true } },
      recipe: { select: { id: true, title: true } },
    },
    orderBy: [{ date: "asc" }, { createdAt: "asc" }],
  });

  return entries.map(serializeMealEntry);
}

export async function createMealEntry(
  userId: string,
  calendarId: string,
  input: CreateMealEntryInput
) {
  const calendar = await assertCalendarAccess(userId, calendarId);
  await assertValidAssignedCook(calendar, input.assignedCookId);
  await assertValidRecipeAccess(userId, calendar, input.recipeId);

  const normalizedTitle = input.customTitle?.trim() || null;
  const recipeId = input.recipeId ?? null;

  if (!normalizedTitle && !recipeId) {
    throw new BadRequestError("Provide a meal title or select a recipe");
  }

  const created = await prisma.mealEntry.create({
    data: {
      calendarId,
      date: parseUtcDate(input.date),
      mealType: input.mealType,
      customTitle: normalizedTitle,
      recipeId,
      notes: input.notes?.trim() || null,
      assignedCookId: input.assignedCookId ?? null,
      createdById: userId,
    },
    include: {
      assignedCook: { select: { id: true, displayName: true } },
      recipe: { select: { id: true, title: true } },
    },
  });

  return serializeMealEntry(created);
}

export async function updateMealEntry(
  userId: string,
  entryId: string,
  input: UpdateMealEntryInput
) {
  const existing = await prisma.mealEntry.findUnique({
    where: { id: entryId },
  });

  if (!existing) {
    throw new NotFoundError("Meal entry not found");
  }

  const calendar = await assertCalendarAccess(userId, existing.calendarId);
  if (input.assignedCookId !== undefined) {
    await assertValidAssignedCook(calendar, input.assignedCookId);
  }
  if (input.recipeId !== undefined) {
    await assertValidRecipeAccess(userId, calendar, input.recipeId);
  }

  const nextTitle =
    input.customTitle !== undefined
      ? input.customTitle?.trim() || null
      : existing.customTitle;
  const nextRecipeId =
    input.recipeId !== undefined ? input.recipeId : existing.recipeId;

  if (!nextTitle && !nextRecipeId) {
    throw new BadRequestError("Provide a meal title or select a recipe");
  }

  const updated = await prisma.mealEntry.update({
    where: { id: entryId },
    data: {
      ...(input.date !== undefined ? { date: parseUtcDate(input.date) } : {}),
      ...(input.mealType !== undefined ? { mealType: input.mealType } : {}),
      ...(input.customTitle !== undefined ? { customTitle: nextTitle } : {}),
      ...(input.recipeId !== undefined ? { recipeId: nextRecipeId } : {}),
      ...(input.notes !== undefined
        ? { notes: input.notes?.trim() || null }
        : {}),
      ...(input.assignedCookId !== undefined
        ? { assignedCookId: input.assignedCookId }
        : {}),
    },
    include: {
      assignedCook: { select: { id: true, displayName: true } },
      recipe: { select: { id: true, title: true } },
    },
  });

  return serializeMealEntry(updated);
}

export async function deleteMealEntry(userId: string, entryId: string) {
  const existing = await prisma.mealEntry.findUnique({
    where: { id: entryId },
    select: { id: true, calendarId: true },
  });

  if (!existing) {
    throw new NotFoundError("Meal entry not found");
  }

  await assertCalendarAccess(userId, existing.calendarId);

  await prisma.mealEntry.delete({
    where: { id: entryId },
  });

  return { deleted: true, id: entryId };
}
