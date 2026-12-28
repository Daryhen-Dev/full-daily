import { NextRequest } from "next/server";
import { z } from "zod";
import { authenticateRequest } from "@/shared/lib/auth/session";
import { handleApiError } from "@/shared/lib/api/errors";
import { ok } from "@/shared/lib/api/response";
import { activityStatusSchema } from "@/modules/activities/activities.schemas";
import { visibilitySchema } from "@/modules/meals/meals.schemas";
import { listAllUserActivities } from "@/modules/activities/activities.service";

const listAllQuerySchema = z.object({
  listId: z.string().uuid("Invalid list ID").optional(),
  categoryId: z.string().uuid("Invalid category ID").optional(),
  status: activityStatusSchema.optional(),
  visibility: visibilitySchema.optional(),
});

export async function GET(req: NextRequest) {
  try {
    const user = await authenticateRequest(req);
    const { searchParams } = new URL(req.url);

    const parsed = listAllQuerySchema.parse({
      listId: searchParams.get("listId") ?? undefined,
      categoryId: searchParams.get("categoryId") ?? undefined,
      status: searchParams.get("status") ?? undefined,
      visibility: searchParams.get("visibility") ?? undefined,
    });

    const items = await listAllUserActivities(user.sub, parsed);
    return ok(items);
  } catch (err) {
    return handleApiError(err);
  }
}
