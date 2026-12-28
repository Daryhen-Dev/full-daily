import { NextRequest } from "next/server";
import { handleApiError, UnauthorizedError } from "@/shared/lib/api/errors";
import { ok } from "@/shared/lib/api/response";
import {
  clearAuthCookies,
  REFRESH_COOKIE_NAME,
  setAuthCookies,
} from "@/shared/lib/auth/session";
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
    const response = handleApiError(error);
    if (response.status === 401) {
      clearAuthCookies(response);
    }
    return response;
  }
}
