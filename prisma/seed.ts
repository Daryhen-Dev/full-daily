import "dotenv/config";
import { Pool } from "pg";
import { PrismaPg } from "@prisma/adapter-pg";
import { PrismaClient } from "../src/generated/prisma/client";
import { hashPassword } from "../src/shared/lib/auth/password";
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

  // Seed Activities: default categories, lists, and sample scheduled items
  const defaultCategories = [
    { name: "Ejercicio", color: "#26734D", visibility: "HOUSEHOLD" as const, householdId: household.id },
    { name: "Tareas del hogar", color: "#C4552D", visibility: "HOUSEHOLD" as const, householdId: household.id },
    { name: "Trabajo", color: "#1D6FA5", visibility: "HOUSEHOLD" as const, householdId: household.id },
    { name: "Salud", color: "#BE3A56", visibility: "HOUSEHOLD" as const, householdId: household.id },
    { name: "Personal", color: "#82388F", visibility: "PRIVATE" as const, householdId: null },
  ];

  const categoryMap = new Map<string, string>();
  for (const cat of defaultCategories) {
    let existingCat = await prisma.activityCategory.findFirst({
      where: {
        name: cat.name,
        ownerUserId: adminUser.id,
        visibility: cat.visibility,
      },
    });
    if (!existingCat) {
      existingCat = await prisma.activityCategory.create({
        data: {
          name: cat.name,
          color: cat.color,
          ownerUserId: adminUser.id,
          householdId: cat.householdId,
          visibility: cat.visibility,
        },
      });
    }
    categoryMap.set(cat.name, existingCat.id);
  }

  let familyList = await prisma.activityList.findFirst({
    where: {
      name: "Pendientes de Casa",
      householdId: household.id,
      visibility: "HOUSEHOLD",
    },
  });
  if (!familyList) {
    familyList = await prisma.activityList.create({
      data: {
        name: "Pendientes de Casa",
        color: "#C4552D",
        ownerUserId: adminUser.id,
        householdId: household.id,
        visibility: "HOUSEHOLD",
      },
    });
  }

  let personalList = await prisma.activityList.findFirst({
    where: {
      name: "Mis Actividades",
      ownerUserId: adminUser.id,
      visibility: "PRIVATE",
    },
  });
  if (!personalList) {
    personalList = await prisma.activityList.create({
      data: {
        name: "Mis Actividades",
        color: "#1D6FA5",
        ownerUserId: adminUser.id,
        householdId: null,
        visibility: "PRIVATE",
      },
    });
  }

  const existingFamilyActivities = await prisma.activity.count({
    where: { listId: familyList.id },
  });
  if (existingFamilyActivities === 0) {
    const now = new Date();
    const todayAt = (hour: number, minute = 0) =>
      new Date(now.getFullYear(), now.getMonth(), now.getDate(), hour, minute, 0, 0);
    const tomorrowAt = (hour: number, minute = 0) =>
      new Date(now.getFullYear(), now.getMonth(), now.getDate() + 1, hour, minute, 0, 0);

    await prisma.activity.createMany({
      data: [
        {
          listId: familyList.id,
          categoryId: categoryMap.get("Ejercicio")!,
          title: "Caminata de 30 minutos",
          description: "Salir al parque antes del desayuno",
          status: "DONE",
          priority: "MEDIUM",
          scheduledAt: todayAt(7, 30),
          completedAt: todayAt(8, 5),
          assignedToId: adminUser.id,
          createdById: adminUser.id,
        },
        {
          listId: familyList.id,
          categoryId: categoryMap.get("Tareas del hogar")!,
          title: "Organizar despensa y revisar ingredientes",
          description: "Anotar lo que falta para el menú semanal",
          status: "IN_PROGRESS",
          priority: "HIGH",
          scheduledAt: todayAt(18, 0),
          assignedToId: memberUser.id,
          createdById: adminUser.id,
        },
        {
          listId: familyList.id,
          categoryId: categoryMap.get("Salud")!,
          title: "Turno control odontológico",
          status: "TODO",
          priority: "HIGH",
          scheduledAt: tomorrowAt(10, 30),
          assignedToId: adminUser.id,
          createdById: adminUser.id,
        },
        {
          listId: personalList.id,
          categoryId: categoryMap.get("Personal")!,
          title: "Leer 20 páginas antes de dormir",
          status: "TODO",
          priority: "LOW",
          scheduledAt: todayAt(21, 30),
          assignedToId: adminUser.id,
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
