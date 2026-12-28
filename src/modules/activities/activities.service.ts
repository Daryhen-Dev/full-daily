import { prisma } from "@/shared/lib/prisma";
import {
  BadRequestError,
  ForbiddenError,
  NotFoundError,
} from "@/shared/lib/api/errors";
import type {
  ActivityPriorityValue,
  ActivityStatusValue,
  CreateActivityCategoryInput,
  CreateActivityInput,
  CreateActivityListInput,
  UpdateActivityInput,
} from "@/modules/activities/activities.schemas";

export async function assertActivityListAccess(userId: string, listId: string) {
  const list = await prisma.activityList.findUnique({
    where: { id: listId },
    include: {
      household: { select: { id: true, name: true } },
    },
  });

  if (!list) {
    throw new NotFoundError("Activity list not found");
  }

  if (list.ownerUserId === userId) {
    return list;
  }

  if (list.visibility === "HOUSEHOLD" && list.householdId) {
    const membership = await prisma.householdMember.findUnique({
      where: {
        householdId_userId: {
          householdId: list.householdId,
          userId,
        },
      },
      select: { id: true },
    });
    if (membership) {
      return list;
    }
  }

  throw new ForbiddenError("You do not have access to this activity list");
}

export async function assertActivityCategoryAccess(
  userId: string,
  categoryId: string,
  list: { visibility: string; householdId: string | null }
) {
  const category = await prisma.activityCategory.findUnique({
    where: { id: categoryId },
    select: {
      id: true,
      ownerUserId: true,
      visibility: true,
      householdId: true,
    },
  });

  if (!category) {
    throw new NotFoundError("Activity category not found");
  }

  if (category.ownerUserId === userId) {
    return category;
  }

  if (category.visibility === "HOUSEHOLD" && category.householdId) {
    if (
      list.visibility === "HOUSEHOLD" &&
      list.householdId &&
      category.householdId === list.householdId
    ) {
      return category;
    }

    const membership = await prisma.householdMember.findUnique({
      where: {
        householdId_userId: {
          householdId: category.householdId,
          userId,
        },
      },
      select: { id: true },
    });

    if (membership) {
      return category;
    }
  }

  throw new ForbiddenError("You do not have access to this activity category");
}

async function assertValidAssignee(
  list: {
    ownerUserId: string;
    visibility: string;
    householdId: string | null;
  },
  assignedToId: string | null | undefined
) {
  if (!assignedToId) return;
  if (assignedToId === list.ownerUserId) return;

  if (list.visibility === "HOUSEHOLD" && list.householdId) {
    const membership = await prisma.householdMember.findUnique({
      where: {
        householdId_userId: {
          householdId: list.householdId,
          userId: assignedToId,
        },
      },
      select: { id: true },
    });
    if (membership) return;
  }

  throw new BadRequestError(
    "Assigned user must be the list owner or a household member"
  );
}

async function assertHouseholdMembership(userId: string, householdId: string) {
  const membership = await prisma.householdMember.findUnique({
    where: {
      householdId_userId: {
        householdId,
        userId,
      },
    },
    select: { id: true },
  });
  if (!membership) {
    throw new ForbiddenError(
      "You must belong to the household to share resources with it"
    );
  }
}

export async function listUserActivityLists(userId: string) {
  const memberships = await prisma.householdMember.findMany({
    where: { userId },
    select: { householdId: true },
  });
  const householdIds = memberships.map((m) => m.householdId);

  const lists = await prisma.activityList.findMany({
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
      household: { select: { id: true, name: true } },
      owner: { select: { id: true, displayName: true } },
      _count: { select: { activities: true } },
    },
    orderBy: [{ visibility: "desc" }, { createdAt: "asc" }],
  });

  return lists.map((l) => ({
    id: l.id,
    name: l.name,
    color: l.color,
    visibility: l.visibility,
    ownerUserId: l.ownerUserId,
    ownerName: l.owner.displayName,
    householdId: l.householdId,
    householdName: l.household?.name ?? null,
    activityCount: l._count.activities,
    createdAt: l.createdAt.toISOString(),
  }));
}

export async function createActivityList(
  userId: string,
  input: CreateActivityListInput
) {
  if (input.visibility === "HOUSEHOLD") {
    if (!input.householdId) {
      throw new BadRequestError("Household is required for shared lists");
    }
    await assertHouseholdMembership(userId, input.householdId);
  }

  const created = await prisma.activityList.create({
    data: {
      name: input.name,
      color: input.color,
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
    color: created.color,
    visibility: created.visibility,
    ownerUserId: created.ownerUserId,
    ownerName: created.owner.displayName,
    householdId: created.householdId,
    householdName: created.household?.name ?? null,
    activityCount: 0,
    createdAt: created.createdAt.toISOString(),
  };
}

export async function listUserActivityCategories(userId: string) {
  const memberships = await prisma.householdMember.findMany({
    where: { userId },
    select: { householdId: true },
  });
  const householdIds = memberships.map((m) => m.householdId);

  const categories = await prisma.activityCategory.findMany({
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
      household: { select: { id: true, name: true } },
    },
    orderBy: [{ name: "asc" }],
  });

  return categories.map((c) => ({
    id: c.id,
    name: c.name,
    color: c.color,
    visibility: c.visibility,
    ownerUserId: c.ownerUserId,
    householdId: c.householdId,
    householdName: c.household?.name ?? null,
    createdAt: c.createdAt.toISOString(),
  }));
}

export async function createActivityCategory(
  userId: string,
  input: CreateActivityCategoryInput
) {
  if (input.visibility === "HOUSEHOLD") {
    if (!input.householdId) {
      throw new BadRequestError("Household is required for shared categories");
    }
    await assertHouseholdMembership(userId, input.householdId);
  }

  const created = await prisma.activityCategory.create({
    data: {
      name: input.name,
      color: input.color,
      ownerUserId: userId,
      visibility: input.visibility,
      householdId: input.visibility === "HOUSEHOLD" ? input.householdId! : null,
    },
    include: {
      household: { select: { id: true, name: true } },
    },
  });

  return {
    id: created.id,
    name: created.name,
    color: created.color,
    visibility: created.visibility,
    ownerUserId: created.ownerUserId,
    householdId: created.householdId,
    householdName: created.household?.name ?? null,
    createdAt: created.createdAt.toISOString(),
  };
}

function serializeActivity(item: {
  id: string;
  listId: string;
  categoryId: string;
  title: string;
  description: string | null;
  status: string;
  priority: string;
  scheduledAt: Date;
  completedAt: Date | null;
  assignedToId: string | null;
  createdById: string;
  createdAt: Date;
  updatedAt: Date;
  category: { id: string; name: string; color: string };
  assignedTo: { id: string; displayName: string } | null;
  list?: {
    id: string;
    name: string;
    color: string;
    visibility: string;
    household: { name: string } | null;
  };
}) {
  return {
    id: item.id,
    listId: item.listId,
    ...(item.list
      ? {
          listName: item.list.name,
          listColor: item.list.color,
          listVisibility: item.list.visibility as "PRIVATE" | "HOUSEHOLD",
          householdName: item.list.household?.name ?? null,
        }
      : {}),
    categoryId: item.categoryId,
    categoryName: item.category.name,
    categoryColor: item.category.color,
    title: item.title,
    description: item.description,
    status: item.status as ActivityStatusValue,
    priority: item.priority as ActivityPriorityValue,
    scheduledAt: item.scheduledAt.toISOString(),
    completedAt: item.completedAt ? item.completedAt.toISOString() : null,
    assignedToId: item.assignedToId,
    assignedToName: item.assignedTo?.displayName ?? null,
    createdById: item.createdById,
    createdAt: item.createdAt.toISOString(),
    updatedAt: item.updatedAt.toISOString(),
  };
}

export async function listAllUserActivities(
  userId: string,
  filters?: {
    listId?: string;
    categoryId?: string;
    status?: ActivityStatusValue;
    visibility?: "PRIVATE" | "HOUSEHOLD";
  }
) {
  const memberships = await prisma.householdMember.findMany({
    where: { userId },
    select: { householdId: true },
  });
  const householdIds = memberships.map((m) => m.householdId);

  const items = await prisma.activity.findMany({
    where: {
      ...(filters?.listId ? { listId: filters.listId } : {}),
      ...(filters?.categoryId ? { categoryId: filters.categoryId } : {}),
      ...(filters?.status ? { status: filters.status } : {}),
      list: {
        ...(filters?.visibility ? { visibility: filters.visibility } : {}),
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
    },
    include: {
      category: { select: { id: true, name: true, color: true } },
      assignedTo: { select: { id: true, displayName: true } },
      list: {
        select: {
          id: true,
          name: true,
          color: true,
          visibility: true,
          household: { select: { name: true } },
        },
      },
    },
    orderBy: [{ scheduledAt: "asc" }],
  });

  return items.map(serializeActivity);
}

export async function listActivitiesInList(
  userId: string,
  listId: string,
  filters?: {
    status?: ActivityStatusValue;
    priority?: ActivityPriorityValue;
    categoryId?: string;
  }
) {
  await assertActivityListAccess(userId, listId);

  const items = await prisma.activity.findMany({
    where: {
      listId,
      ...(filters?.status ? { status: filters.status } : {}),
      ...(filters?.priority ? { priority: filters.priority } : {}),
      ...(filters?.categoryId ? { categoryId: filters.categoryId } : {}),
    },
    include: {
      category: { select: { id: true, name: true, color: true } },
      assignedTo: { select: { id: true, displayName: true } },
    },
    orderBy: [{ status: "asc" }, { scheduledAt: "asc" }],
  });

  return items.map(serializeActivity);
}

export async function createActivity(
  userId: string,
  listId: string,
  input: CreateActivityInput
) {
  const list = await assertActivityListAccess(userId, listId);
  await assertActivityCategoryAccess(userId, input.categoryId, list);
  await assertValidAssignee(list, input.assignedToId);

  const scheduledDate = new Date(input.scheduledAt);
  if (Number.isNaN(scheduledDate.getTime())) {
    throw new BadRequestError("Invalid scheduledAt date/time");
  }

  const status = input.status ?? "TODO";

  const created = await prisma.activity.create({
    data: {
      listId,
      categoryId: input.categoryId,
      title: input.title,
      description: input.description?.trim() || null,
      status,
      priority: input.priority,
      scheduledAt: scheduledDate,
      completedAt: status === "DONE" ? new Date() : null,
      assignedToId: input.assignedToId ?? null,
      createdById: userId,
    },
    include: {
      category: { select: { id: true, name: true, color: true } },
      assignedTo: { select: { id: true, displayName: true } },
    },
  });

  return serializeActivity(created);
}

export async function updateActivity(
  userId: string,
  activityId: string,
  input: UpdateActivityInput
) {
  const existing = await prisma.activity.findUnique({
    where: { id: activityId },
  });

  if (!existing) {
    throw new NotFoundError("Activity not found");
  }

  let targetList = await assertActivityListAccess(userId, existing.listId);
  if (input.listId && input.listId !== existing.listId) {
    targetList = await assertActivityListAccess(userId, input.listId);
  }

  if (input.categoryId) {
    await assertActivityCategoryAccess(userId, input.categoryId, targetList);
  }

  if (input.assignedToId !== undefined || targetList.id !== existing.listId) {
    const effectiveAssignedToId =
      input.assignedToId !== undefined
        ? input.assignedToId
        : existing.assignedToId;
    await assertValidAssignee(targetList, effectiveAssignedToId);
  }

  let nextScheduledAt: Date | undefined;
  if (input.scheduledAt !== undefined) {
    nextScheduledAt = new Date(input.scheduledAt);
    if (Number.isNaN(nextScheduledAt.getTime())) {
      throw new BadRequestError("Invalid scheduledAt date/time");
    }
  }

  let nextCompletedAt: Date | null | undefined = undefined;
  if (input.status !== undefined) {
    if (input.status === "DONE" && existing.status !== "DONE") {
      nextCompletedAt = new Date();
    } else if (input.status !== "DONE" && existing.status === "DONE") {
      nextCompletedAt = null;
    }
  }

  const updated = await prisma.activity.update({
    where: { id: activityId },
    data: {
      ...(input.listId !== undefined ? { listId: input.listId } : {}),
      ...(input.categoryId !== undefined
        ? { categoryId: input.categoryId }
        : {}),
      ...(input.title !== undefined ? { title: input.title } : {}),
      ...(input.description !== undefined
        ? { description: input.description?.trim() || null }
        : {}),
      ...(input.status !== undefined ? { status: input.status } : {}),
      ...(input.priority !== undefined ? { priority: input.priority } : {}),
      ...(nextScheduledAt !== undefined
        ? { scheduledAt: nextScheduledAt }
        : {}),
      ...(nextCompletedAt !== undefined
        ? { completedAt: nextCompletedAt }
        : {}),
      ...(input.assignedToId !== undefined
        ? { assignedToId: input.assignedToId }
        : {}),
    },
    include: {
      category: { select: { id: true, name: true, color: true } },
      assignedTo: { select: { id: true, displayName: true } },
    },
  });

  return serializeActivity(updated);
}

export async function deleteActivity(userId: string, activityId: string) {
  const existing = await prisma.activity.findUnique({
    where: { id: activityId },
    select: { id: true, listId: true },
  });

  if (!existing) {
    throw new NotFoundError("Activity not found");
  }

  await assertActivityListAccess(userId, existing.listId);

  await prisma.activity.delete({
    where: { id: activityId },
  });

  return { deleted: true, id: activityId };
}
