import { NextRequest } from "next/server";
import { handleApiError } from "@/shared/lib/api/errors";
import { ok } from "@/shared/lib/api/response";
import { clearAuthCookies, REFRESH_COOKIE_NAME } from "@/shared/lib/auth/session";
import { refreshSchema } from "@/modules/core/core.schemas";
import { logoutUserSession } from "@/modules/core/core.service";

export async function POST(request: NextRequest) {
  try {
    let bodyToken: string | undefined;
    const rawText = await request.text();
    if (rawText.trim().length > 0) {
      const parsed = refreshSchema.parse(JSON.parse(rawText));
      bodyToken = parsed.refreshToken;
    }

    const token =
      bodyToken || request.cookies.get(REFRESH_COOKIE_NAME)?.value;

    if (token) {
      await logoutUserSession(token);
    }

    const response = ok({ loggedOut: true }, 200);
    clearAuthCookies(response);
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
