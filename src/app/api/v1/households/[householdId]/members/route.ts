import { NextRequest } from "next/server";
import { handleApiError } from "@/lib/api/errors";
import { ok } from "@/lib/api/response";
import { authenticateRequest } from "@/lib/auth/session";
import { addHouseholdMemberSchema } from "@/modules/core/core.schemas";
import { addHouseholdMember } from "@/modules/core/core.service";

export async function POST(
  request: NextRequest,
  context: { params: Promise<{ householdId: string }> }
) {
  try {
    const auth = await authenticateRequest(request);
    const { householdId } = await context.params;
    const body = await request.json();
    const input = addHouseholdMemberSchema.parse(body);
    const member = await addHouseholdMember(auth.sub, householdId, input);
    return ok(member, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
