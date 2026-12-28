import { NextRequest, NextResponse } from "next/server";
import { UnauthorizedError } from "@/shared/lib/api/errors";
import {
  AccessTokenPayload,
  REFRESH_TOKEN_TTL_DAYS,
  verifyAccessToken,
} from "@/shared/lib/auth/jwt";

export const ACCESS_COOKIE_NAME = "fd_access_token";
export const REFRESH_COOKIE_NAME = "fd_refresh_token";

const isProd = process.env.NODE_ENV === "production";

export function setAuthCookies(
  response: NextResponse,
  accessToken: string,
  refreshToken: string
): void {
  response.cookies.set(ACCESS_COOKIE_NAME, accessToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 15, // 15 minutes
  });

  response.cookies.set(REFRESH_COOKIE_NAME, refreshToken, {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    maxAge: 60 * 60 * 24 * REFRESH_TOKEN_TTL_DAYS,
  });
}

export function clearAuthCookies(response: NextResponse): void {
  response.cookies.set(ACCESS_COOKIE_NAME, "", {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
  response.cookies.set(REFRESH_COOKIE_NAME, "", {
    httpOnly: true,
    secure: isProd,
    sameSite: "lax",
    path: "/",
    maxAge: 0,
  });
}

export async function authenticateRequest(
  request: NextRequest
): Promise<AccessTokenPayload> {
  const authHeader = request.headers.get("authorization");
  if (authHeader && authHeader.startsWith("Bearer ")) {
    const token = authHeader.slice("Bearer ".length).trim();
    if (!token) {
      throw new UnauthorizedError("Missing bearer token");
    }
    return verifyAccessToken(token);
  }

  const cookieToken = request.cookies.get(ACCESS_COOKIE_NAME)?.value;
  if (cookieToken) {
    return verifyAccessToken(cookieToken);
  }

  throw new UnauthorizedError("Authentication required");
}
