import { NextRequest } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/shared/lib/api/errors";
import { ok } from "@/shared/lib/api/response";
import { authenticateRequest } from "@/shared/lib/auth/session";
import { updateMealEntrySchema } from "@/modules/meals/meals.schemas";
import {
  deleteMealEntry,
  updateMealEntry,
} from "@/modules/meals/meals.service";

const entryIdSchema = z.string().uuid("Invalid entry ID");

export async function PATCH(
  request: NextRequest,
  context: { params: Promise<{ entryId: string }> }
) {
  try {
    const auth = await authenticateRequest(request);
    const { entryId: rawEntryId } = await context.params;
    const entryId = entryIdSchema.parse(rawEntryId);
    const body = await request.json();
    const input = updateMealEntrySchema.parse(body);
    const updated = await updateMealEntry(auth.sub, entryId, input);
    return ok(updated, 200);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function DELETE(
  request: NextRequest,
  context: { params: Promise<{ entryId: string }> }
) {
  try {
    const auth = await authenticateRequest(request);
    const { entryId: rawEntryId } = await context.params;
    const entryId = entryIdSchema.parse(rawEntryId);
    const result = await deleteMealEntry(auth.sub, entryId);
    return ok(result, 200);
  } catch (error) {
    return handleApiError(error);
  }
}
