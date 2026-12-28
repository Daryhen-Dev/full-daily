import { NextRequest } from "next/server";
import { z } from "zod";
import { handleApiError } from "@/shared/lib/api/errors";
import { ok } from "@/shared/lib/api/response";
import { authenticateRequest } from "@/shared/lib/auth/session";
import { addHouseholdMemberSchema } from "@/modules/core/core.schemas";
import { addHouseholdMember } from "@/modules/core/core.service";

const uuidParamSchema = z.string().uuid("Invalid household ID");

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ householdId: string }> }
) {
  try {
    const auth = await authenticateRequest(request);
    const { householdId: rawHouseholdId } = await context.params;
    const householdId = uuidParamSchema.parse(rawHouseholdId);
    const body = await request.json();
    const input = addHouseholdMemberSchema.parse(body);
    const member = await addHouseholdMember(auth.sub, householdId, input);
    return ok(member, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
