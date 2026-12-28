import { prisma } from "@/shared/lib/prisma";
import { ok } from "@/shared/lib/api/response";
import { handleApiError } from "@/shared/lib/api/errors";

export async function GET() {
  try {
    await prisma.$queryRaw`SELECT 1`;
    return ok({
      status: "ok",
      database: "connected",
      timestamp: new Date().toISOString(),
    });
  } catch (error) {
    return handleApiError(error);
  }
}
