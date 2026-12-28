import { NextRequest } from "next/server";
import { handleApiError } from "@/shared/lib/api/errors";
import { ok } from "@/shared/lib/api/response";
import { authenticateRequest } from "@/shared/lib/auth/session";
import { createCalendarSchema } from "@/modules/meals/meals.schemas";
import {
  createMealCalendar,
  listUserCalendars,
} from "@/modules/meals/meals.service";

export async function GET(request: NextRequest) {
  try {
    const auth = await authenticateRequest(request);
    const calendars = await listUserCalendars(auth.sub);
    return ok(calendars, 200);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await authenticateRequest(request);
    const body = await request.json();
    const input = createCalendarSchema.parse(body);
    const calendar = await createMealCalendar(auth.sub, input);
    return ok(calendar, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
