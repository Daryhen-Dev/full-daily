import { NextRequest } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/shared/lib/api/errors";
import { ok } from "@/shared/lib/api/response";
import { authenticateRequest } from "@/shared/lib/auth/session";
import {
  activityPrioritySchema,
  activityStatusSchema,
  createActivitySchema,
} from "@/modules/activities/activities.schemas";
import {
  createActivity,
  listActivitiesInList,
} from "@/modules/activities/activities.service";

const uuidParamSchema = z.string().uuid("ID de lista inválido");

export async function GET(
  request: NextRequest,
  context: { params: Promise<{ listId: string }> }
) {
  try {
    const auth = await authenticateRequest(request);
    const { listId: rawListId } = await context.params;
    const listId = uuidParamSchema.parse(rawListId);

    const statusParam = request.nextUrl.searchParams.get("status");
    const priorityParam = request.nextUrl.searchParams.get("priority");
    const categoryIdParam = request.nextUrl.searchParams.get("categoryId");

    const filters = {
      ...(statusParam
        ? { status: activityStatusSchema.parse(statusParam) }
        : {}),
      ...(priorityParam
        ? { priority: activityPrioritySchema.parse(priorityParam) }
        : {}),
      ...(categoryIdParam
        ? { categoryId: z.string().uuid().parse(categoryIdParam) }
        : {}),
    };

    const items = await listActivitiesInList(auth.sub, listId, filters);
    return ok(items, 200);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ listId: string }> }
) {
  try {
    const auth = await authenticateRequest(request);
    const { listId: rawListId } = await context.params;
    const listId = uuidParamSchema.parse(rawListId);
    const body = await request.json();
    const input = createActivitySchema.parse(body);
    const created = await createActivity(auth.sub, listId, input);
    return ok(created, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
