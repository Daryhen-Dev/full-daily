import { NextRequest } from "next/server";
import { handleApiError } from "@/shared/lib/api/errors";
import { ok } from "@/shared/lib/api/response";
import { authenticateRequest } from "@/shared/lib/auth/session";
import { getUserProfile } from "@/modules/core/core.service";

export async function GET(request: NextRequest) {
  try {
    const auth = await authenticateRequest(request);
    const profile = await getUserProfile(auth.sub);
    return ok(profile, 200);
  } catch (error) {
    return handleApiError(error);
  }
}
