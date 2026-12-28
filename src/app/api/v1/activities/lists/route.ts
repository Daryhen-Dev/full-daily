import { NextRequest } from "next/server";
import { handleApiError } from "@/shared/lib/api/errors";
import { ok } from "@/shared/lib/api/response";
import { authenticateRequest } from "@/shared/lib/auth/session";
import { createActivityListSchema } from "@/modules/activities/activities.schemas";
import {
  createActivityList,
  listUserActivityLists,
} from "@/modules/activities/activities.service";

export async function GET(request: NextRequest) {
  try {
    const auth = await authenticateRequest(request);
    const lists = await listUserActivityLists(auth.sub);
    return ok(lists, 200);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await authenticateRequest(request);
    const body = await request.json();
    const input = createActivityListSchema.parse(body);
    const created = await createActivityList(auth.sub, input);
    return ok(created, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
