import "dotenv/config";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { hashPassword } from "../src/lib/auth/password";
import {
  addDaysIsoDate,
  getMondayIsoDate,
  parseUtcDate,
} from "../src/modules/meals/week-utils";

const connectionString = process.env.DATABASE_URL;
if (!connectionString) {
  throw new Error("DATABASE_URL is required to run seed");
}

const pool = new Pool({ connectionString });
const prisma = new PrismaClient({ adapter: new PrismaPg(pool) });

async function main() {
  const passwordHash = await hashPassword("Password123!");

  const adminUser = await prisma.user.upsert({
    where: { email: "demo@fulldaily.local" },
    update: {},
    create: {
      email: "demo@fulldaily.local",
      passwordHash,
      displayName: "Alex (Admin)",
    },
  });

  const memberUser = await prisma.user.upsert({
    where: { email: "member@fulldaily.local" },
    update: {},
    create: {
      email: "member@fulldaily.local",
      passwordHash,
      displayName: "Sam (Family)",
    },
  });

  let household = await prisma.household.findFirst({
    where: { name: "Family Home", createdById: adminUser.id },
  });

  if (!household) {
    household = await prisma.household.create({
      data: {
        name: "Family Home",
        createdById: adminUser.id,
        members: {
          create: [
            { userId: adminUser.id, role: "ADMIN" },
            { userId: memberUser.id, role: "MEMBER" },
          ],
        },
      },
    });
  }

  let familyCalendar = await prisma.mealCalendar.findFirst({
    where: {
      name: "Weekly Family Menu",
      householdId: household.id,
      visibility: "HOUSEHOLD",
    },
  });

  if (!familyCalendar) {
    familyCalendar = await prisma.mealCalendar.create({
      data: {
        name: "Weekly Family Menu",
        ownerUserId: adminUser.id,
        householdId: household.id,
        visibility: "HOUSEHOLD",
      },
    });
  }

  const personalCalendar = await prisma.mealCalendar.findFirst({
    where: {
      name: "My Personal Plan",
      ownerUserId: adminUser.id,
      visibility: "PRIVATE",
    },
  });

  if (!personalCalendar) {
    await prisma.mealCalendar.create({
      data: {
        name: "My Personal Plan",
        ownerUserId: adminUser.id,
        householdId: null,
        visibility: "PRIVATE",
      },
    });
  }

  const existingEntries = await prisma.mealEntry.count({
    where: { calendarId: familyCalendar.id },
  });

  if (existingEntries === 0) {
    const monday = getMondayIsoDate();
    await prisma.mealEntry.createMany({
      data: [
        {
          calendarId: familyCalendar.id,
          date: parseUtcDate(monday),
          mealType: "BREAKFAST",
          customTitle: "Oatmeal with berries",
          notes: "Use almond milk",
          assignedCookId: adminUser.id,
          createdById: adminUser.id,
        },
        {
          calendarId: familyCalendar.id,
          date: parseUtcDate(monday),
          mealType: "LUNCH",
          customTitle: "Grilled chicken salad",
          assignedCookId: memberUser.id,
          createdById: adminUser.id,
        },
        {
          calendarId: familyCalendar.id,
          date: parseUtcDate(addDaysIsoDate(monday, 1)),
          mealType: "DINNER",
          customTitle: "Homemade beef tacos",
          notes: "Prep guacamole ahead",
          assignedCookId: adminUser.id,
          createdById: adminUser.id,
        },
        {
          calendarId: familyCalendar.id,
          date: parseUtcDate(addDaysIsoDate(monday, 2)),
          mealType: "LUNCH",
          customTitle: "Pasta pesto with cherry tomatoes",
          assignedCookId: memberUser.id,
          createdById: memberUser.id,
        },
        {
          calendarId: familyCalendar.id,
          date: parseUtcDate(addDaysIsoDate(monday, 4)),
          mealType: "DINNER",
          customTitle: "Friday homemade pizza night",
          notes: "Let dough rise 2 hours",
          assignedCookId: adminUser.id,
          createdById: adminUser.id,
        },
      ],
    });
  }

  console.log("Seed completed successfully.");
}

main()
  .catch((err) => {
    console.error("Seed failed:", err);
    process.exit(1);
  })
  .finally(async () => {
    await prisma.$disconnect();
    await pool.end();
  });
