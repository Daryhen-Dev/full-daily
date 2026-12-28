import { NextRequest } from "next/server";
import { z } from "zod";
import { BadRequestError, handleApiError } from "@/shared/lib/api/errors";
import { ok } from "@/shared/lib/api/response";
import { authenticateRequest } from "@/shared/lib/auth/session";
import {
  createMealEntrySchema,
  isoDateSchema,
} from "@/modules/meals/meals.schemas";
import {
  createMealEntry,
  listWeekMealEntries,
} from "@/modules/meals/meals.service";
import { getMondayIsoDate } from "@/modules/meals/week-utils";

const calendarIdSchema = z.string().uuid("Invalid calendar ID");

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ calendarId: string }> }
) {
  try {
    const auth = await authenticateRequest(request);
    const { calendarId: rawCalendarId } = await context.params;
    const calendarId = calendarIdSchema.parse(rawCalendarId);
    const rawWeekStart = request.nextUrl.searchParams.get("weekStart");

    let weekStart = getMondayIsoDate();
    if (rawWeekStart) {
      const parsed = isoDateSchema.safeParse(rawWeekStart);
      if (!parsed.success) {
        throw new BadRequestError("weekStart must be a valid YYYY-MM-DD date");
      }
      weekStart = parsed.data;
    }

    const entries = await listWeekMealEntries(auth.sub, calendarId, weekStart);
    return ok({ weekStart, entries }, 200);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ calendarId: string }> }
) {
  try {
    const auth = await authenticateRequest(request);
    const { calendarId: rawCalendarId } = await context.params;
    const calendarId = calendarIdSchema.parse(rawCalendarId);
    const body = await request.json();
    const input = createMealEntrySchema.parse(body);
    const entry = await createMealEntry(auth.sub, calendarId, input);
    return ok(entry, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
