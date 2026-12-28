import { afterAll, beforeAll, describe, expect, it } from "bun:test";
import crypto from "node:crypto";
import { prisma } from "@/shared/lib/prisma";
import {
  addHouseholdMember,
  createHousehold,
  registerUser,
} from "@/modules/core/core.service";
import { createActivitySchema } from "@/modules/activities/activities.schemas";
import {
  createActivity,
  createActivityCategory,
  createActivityList,
  deleteActivity,
  listActivitiesInList,
  listAllUserActivities,
  listUserActivityLists,
  updateActivity,
} from "@/modules/activities/activities.service";

const runId = crypto.randomUUID().slice(0, 8);
const createdUserIds: string[] = [];
const createdHouseholdIds: string[] = [];

describe("activities schemas", () => {
  it("requires categoryId, scheduledAt, and 3-level priority", () => {
    const missingCategory = createActivitySchema.safeParse({
      title: "Correr 5km",
      priority: "HIGH",
      scheduledAt: "2026-12-29T07:30:00.000Z",
    });
    expect(missingCategory.success).toBe(false);

    const missingDate = createActivitySchema.safeParse({
      categoryId: crypto.randomUUID(),
      title: "Correr 5km",
      priority: "HIGH",
      scheduledAt: "",
    });
    expect(missingDate.success).toBe(false);

    const invalidPriority = createActivitySchema.safeParse({
      categoryId: crypto.randomUUID(),
      title: "Correr 5km",
      priority: "URGENT",
      scheduledAt: "2026-12-29T07:30:00.000Z",
    });
    expect(invalidPriority.success).toBe(false);

    const valid = createActivitySchema.safeParse({
      categoryId: crypto.randomUUID(),
      title: "Correr 5km",
      priority: "MEDIUM",
      scheduledAt: "2026-12-29T07:30:00.000Z",
    });
    expect(valid.success).toBe(true);
  });
});

describe("activities authorization & lifecycle", () => {
  let ownerId = "";
  let memberId = "";
  let outsiderId = "";
  let householdId = "";

  beforeAll(async () => {
    const owner = await registerUser({
      email: `act-owner-${runId}@fulldaily.local`,
      password: "Password123!",
      displayName: "Act Owner",
    });
    ownerId = owner.user.id;
    createdUserIds.push(ownerId);

    const member = await registerUser({
      email: `act-member-${runId}@fulldaily.local`,
      password: "Password123!",
      displayName: "Act Family",
    });
    memberId = member.user.id;
    createdUserIds.push(memberId);

    const outsider = await registerUser({
      email: `act-outsider-${runId}@fulldaily.local`,
      password: "Password123!",
      displayName: "Act Outsider",
    });
    outsiderId = outsider.user.id;
    createdUserIds.push(outsiderId);

    const hh = await createHousehold(ownerId, {
      name: `Act Family ${runId}`,
    });
    householdId = hh.id;
    createdHouseholdIds.push(householdId);

    await addHouseholdMember(ownerId, householdId, {
      email: `act-member-${runId}@fulldaily.local`,
      role: "MEMBER",
    });
  });

  afterAll(async () => {
    if (createdUserIds.length > 0) {
      await prisma.activity.deleteMany({
        where: { createdById: { in: createdUserIds } },
      });
      await prisma.activityList.deleteMany({
        where: { ownerUserId: { in: createdUserIds } },
      });
      await prisma.activityCategory.deleteMany({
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

  it("isolates PRIVATE lists and blocks cross-tenant PRIVATE categories", async () => {
    const ownerPrivateCat = await createActivityCategory(ownerId, {
      name: "Gym",
      color: "#26734D",
      visibility: "PRIVATE",
      householdId: null,
    });
    const outsiderPrivateCat = await createActivityCategory(outsiderId, {
      name: "Secret",
      color: "#BE3A56",
      visibility: "PRIVATE",
      householdId: null,
    });
    const privateList = await createActivityList(ownerId, {
      name: "Private Tasks",
      color: "#C4552D",
      visibility: "PRIVATE",
      householdId: null,
    });

    // Cross-tenant private category must be rejected
    await expect(
      createActivity(ownerId, privateList.id, {
        categoryId: outsiderPrivateCat.id,
        title: "Cross-tenant attempt",
        priority: "HIGH",
        scheduledAt: "2026-12-29T09:00:00.000Z",
        status: "TODO",
      })
    ).rejects.toThrow("do not have access to this activity category");

    // Owner creates in private list with own category
    const created = await createActivity(ownerId, privateList.id, {
      categoryId: ownerPrivateCat.id,
      title: "Entrenar piernas",
      priority: "HIGH",
      scheduledAt: "2026-12-29T09:00:00.000Z",
      status: "TODO",
    });
    expect(created.categoryName).toBe("Gym");
    expect(created.completedAt).toBeNull();

    // Family member cannot access owner's PRIVATE list
    await expect(listActivitiesInList(memberId, privateList.id)).rejects.toThrow(
      "do not have access to this activity list"
    );
  });

  it("allows HOUSEHOLD collaboration and tracks completedAt on status transitions", async () => {
    const sharedCat = await createActivityCategory(ownerId, {
      name: "Hogar",
      color: "#C4552D",
      visibility: "HOUSEHOLD",
      householdId,
    });
    const sharedList = await createActivityList(ownerId, {
      name: "Casa",
      color: "#1D6FA5",
      visibility: "HOUSEHOLD",
      householdId,
    });

    const memberLists = await listUserActivityLists(memberId);
    expect(memberLists.some((l) => l.id === sharedList.id)).toBe(true);

    const created = await createActivity(memberId, sharedList.id, {
      categoryId: sharedCat.id,
      title: "Lavar la ropa",
      priority: "MEDIUM",
      scheduledAt: "2026-12-29T15:00:00.000Z",
      status: "TODO",
      assignedToId: ownerId,
    });

    // Transition TODO -> DONE sets completedAt
    const done = await updateActivity(ownerId, created.id, { status: "DONE" });
    expect(done.status).toBe("DONE");
    expect(done.completedAt).not.toBeNull();

    // Transition DONE -> TODO clears completedAt
    const reopened = await updateActivity(memberId, created.id, {
      status: "TODO",
    });
    expect(reopened.status).toBe("TODO");
    expect(reopened.completedAt).toBeNull();

    // Moving a household activity assigned to another member into a PRIVATE list
    // without clearing assignedToId must be rejected
    const memberPrivateList = await createActivityList(memberId, {
      name: "Member Private",
      color: "#26734D",
      visibility: "PRIVATE",
      householdId: null,
    });
    await expect(
      updateActivity(memberId, created.id, { listId: memberPrivateList.id })
    ).rejects.toThrow("Assigned user must be the list owner or a household member");

    // Moving while clearing assignedToId succeeds
    const moved = await updateActivity(memberId, created.id, {
      listId: memberPrivateList.id,
      assignedToId: null,
    });
    expect(moved.listId).toBe(memberPrivateList.id);
    expect(moved.assignedToId).toBeNull();

    // Outsider cannot delete
    await expect(deleteActivity(outsiderId, created.id)).rejects.toThrow(
      "do not have access to this activity list"
    );

    const deleted = await deleteActivity(memberId, created.id);
    expect(deleted.deleted).toBe(true);
  });

  it("lists all accessible activities strictly chronologically without priority ordering and isolates private lists", async () => {
    const cat = await createActivityCategory(ownerId, {
      name: "Cronometro",
      color: "#1D6FA5",
      visibility: "HOUSEHOLD",
      householdId,
    });
    const privateList = await createActivityList(ownerId, {
      name: "Solo Owner",
      color: "#82388F",
      visibility: "PRIVATE",
      householdId: null,
    });
    const sharedList = await createActivityList(ownerId, {
      name: "Familia Crono",
      color: "#26734D",
      visibility: "HOUSEHOLD",
      householdId,
    });

    const earlierLow = await createActivity(ownerId, sharedList.id, {
      categoryId: cat.id,
      title: "Actividad cercana baja prioridad",
      priority: "LOW",
      scheduledAt: "2026-12-29T08:00:00.000Z",
      status: "TODO",
    });
    const laterHigh = await createActivity(ownerId, privateList.id, {
      categoryId: cat.id,
      title: "Actividad lejana alta prioridad",
      priority: "HIGH",
      scheduledAt: "2026-12-29T18:00:00.000Z",
      status: "TODO",
    });

    const ownerAll = await listAllUserActivities(ownerId, {
      categoryId: cat.id,
    });
    expect(ownerAll.map((a) => a.id)).toEqual([earlierLow.id, laterHigh.id]);
    expect(ownerAll[0].listName).toBe("Familia Crono");
    expect(ownerAll[1].listName).toBe("Solo Owner");

    const memberAll = await listAllUserActivities(memberId, {
      categoryId: cat.id,
    });
    expect(memberAll.map((a) => a.id)).toEqual([earlierLow.id]);

    const outsiderAll = await listAllUserActivities(outsiderId, {
      categoryId: cat.id,
    });
    expect(outsiderAll).toEqual([]);
  });
});
