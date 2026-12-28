import { NextRequest } from "next/server";
import { handleApiError } from "@/shared/lib/api/errors";
import { ok } from "@/shared/lib/api/response";
import { authenticateRequest } from "@/shared/lib/auth/session";
import { createHouseholdSchema } from "@/modules/core/core.schemas";
import {
  createHousehold,
  listUserHouseholds,
} from "@/modules/core/core.service";

export async function GET(request: NextRequest) {
  try {
    const auth = await authenticateRequest(request);
    const households = await listUserHouseholds(auth.sub);
    return ok(households, 200);
  } catch (error) {
    return handleApiError(error);
  }
}

export async function POST(request: NextRequest) {
  try {
    const auth = await authenticateRequest(request);
    const body = await request.json();
    const input = createHouseholdSchema.parse(body);
    const household = await createHousehold(auth.sub, input);
    return ok(household, 201);
  } catch (error) {
    return handleApiError(error);
  }
}
