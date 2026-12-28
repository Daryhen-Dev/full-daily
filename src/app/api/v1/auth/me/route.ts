import { NextRequest } from "next/server";
import { handleApiError } from "@/lib/api/errors";
import { ok } from "@/lib/api/response";
import { authenticateRequest } from "@/lib/auth/session";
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
