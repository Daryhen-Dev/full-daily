import { NextRequest } from "next/server";
import { handleApiError, UnauthorizedError } from "@/lib/api/errors";
import { ok } from "@/lib/api/response";
import { REFRESH_COOKIE_NAME, setAuthCookies } from "@/lib/auth/session";
import { refreshSchema } from "@/modules/core/core.schemas";
import { refreshUserSession } from "@/modules/core/core.service";

export async function POST(request: NextRequest) {
  try {
    let parsedBody: { refreshToken?: string; deviceName?: string } = {};
    const rawText = await request.text();
    if (rawText.trim().length > 0) {
      parsedBody = refreshSchema.parse(JSON.parse(rawText));
    }

    const token =
      parsedBody.refreshToken ||
      request.cookies.get(REFRESH_COOKIE_NAME)?.value;

    if (!token) {
      throw new UnauthorizedError("Refresh token is required");
    }

    const result = await refreshUserSession(token, parsedBody.deviceName);
    const response = ok(result, 200);
    setAuthCookies(response, result.accessToken, result.refreshToken);
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
