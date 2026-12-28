import { NextRequest } from "next/server";
import { handleApiError } from "@/lib/api/errors";
import { ok } from "@/lib/api/response";
import { setAuthCookies } from "@/lib/auth/session";
import { loginSchema } from "@/modules/core/core.schemas";
import { loginUser } from "@/modules/core/core.service";

export async function POST(request: NextRequest) {
  try {
    const body = await request.json();
    const input = loginSchema.parse(body);
    const result = await loginUser(input);

    const response = ok(result, 200);
    setAuthCookies(response, result.accessToken, result.refreshToken);
    return response;
  } catch (error) {
    return handleApiError(error);
  }
}
