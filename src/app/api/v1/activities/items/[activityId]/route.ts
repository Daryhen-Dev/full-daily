import { NextRequest } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/shared/lib/api/errors";
import { ok } from "@/shared/lib/api/response";
import { authenticateRequest } from "@/shared/lib/auth/session";
import { updateActivitySchema } from "@/modules/activities/activities.schemas";
import {
  deleteActivity,
  updateActivity,
} from "@/modules/activities/activities.service";

const uuidParamSchema = z.string().uuid("ID de actividad inválido");

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ activityId: string }> }
) {
  try {
    const auth = await authenticateRequest(request);
    const { activityId: rawId } = await context.params;
    const activityId = uuidParamSchema.parse(rawId);
    const body = await request.json();
    const input = updateActivitySchema.parse(body);
    const updated = await updateActivity(auth.sub, activityId, input);
    return ok(updated, 200);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ activityId: string }> }
) {
  try {
    const auth = await authenticateRequest(request);
    const { activityId: rawId } = await context.params;
    const activityId = uuidParamSchema.parse(rawId);
    const result = await deleteActivity(auth.sub, activityId);
    return ok(result, 200);
  } catch (error) {
    return handleApiError(error);
  }
}
