import { NextRequest } from "next/server";
import { handleApiError } from "@/shared/lib/api/errors";
import { ok } from "@/shared/lib/api/response";
import { authenticateRequest } from "@/shared/lib/auth/session";
import { createActivityCategorySchema } from "@/modules/activities/activities.schemas";
import {
  createActivityCategory,
  listUserActivityCategories,
} from "@/modules/activities/activities.service";

export async function GET(request: NextRequest) {
  try {
    const auth = await authenticateRequest(request);
    const categories = await listUserActivityCategories(auth.sub);
    return ok(categories, 200);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await authenticateRequest(request);
    const body = await request.json();
    const input = createActivityCategorySchema.parse(body);
    const created = await createActivityCategory(auth.sub, input);
    return ok(created, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
