import { afterAll, describe, expect, it } from "bun:test";
import crypto from "node:crypto";
import { prisma } from "@/shared/lib/prisma";
import { hashPassword, verifyPassword } from "@/shared/lib/auth/password";
import { signAccessToken, verifyAccessToken } from "@/shared/lib/auth/jwt";
import {
  addHouseholdMember,
  createHousehold,
  getUserProfile,
  loginUser,
  logoutUserSession,
  refreshUserSession,
  registerUser,
} from "@/modules/core/core.service";

const runId = crypto.randomUUID().slice(0, 8);
const adminEmail = `core-admin-${runId}@fulldaily.local`;
const memberEmail = `core-member-${runId}@fulldaily.local`;
const createdUserIds: string[] = [];
const createdHouseholdIds: string[] = [];

afterAll(async () => {
  if (createdHouseholdIds.length > 0) {
    await prisma.household.deleteMany({
      where: { id: { in: createdHouseholdIds } },
    });
  }
  if (createdUserIds.length > 0) {
    await prisma.user.deleteMany({
      where: { id: { in: createdUserIds } },
    });
  }
});

describe("core auth utilities", () => {
  it("hashes and verifies passwords correctly", async () => {
    const hash = await hashPassword("SuperSecret123!");
    expect(hash).not.toBe("SuperSecret123!");
    expect(await verifyPassword("SuperSecret123!", hash)).toBe(true);
    expect(await verifyPassword("WrongPassword", hash)).toBe(false);
  });

  it("signs and verifies JWT access tokens and rejects tampered tokens", async () => {
    const token = await signAccessToken({
      sub: "11111111-1111-1111-1111-111111111111",
      email: "jwt@fulldaily.local",
      displayName: "JWT User",
    });

    const payload = await verifyAccessToken(token);
    expect(payload.sub).toBe("11111111-1111-1111-1111-111111111111");
    expect(payload.email).toBe("jwt@fulldaily.local");
    expect(payload.displayName).toBe("JWT User");

    await expect(verifyAccessToken(`${token}tampered`)).rejects.toThrow();
  });
});

describe("core auth & household service", () => {
  let adminId = "";
  let memberId = "";
  let latestRefreshToken = "";

  it("registers users, rejects duplicate emails, and logs in", async () => {
    const reg = await registerUser({
      email: adminEmail,
      password: "Password123!",
      displayName: "Core Admin",
      deviceName: "Bun Test",
    });
    adminId = reg.user.id;
    createdUserIds.push(adminId);
    latestRefreshToken = reg.refreshToken;

    expect(reg.accessToken.length).toBeGreaterThan(20);
    expect(reg.refreshToken.length).toBeGreaterThan(20);

    await expect(
      registerUser({
        email: adminEmail,
        password: "Password123!",
        displayName: "Duplicate",
      })
    ).rejects.toThrow("already exists");

    const login = await loginUser({
      email: adminEmail,
      password: "Password123!",
      deviceName: "Android Pixel",
    });
    expect(login.user.id).toBe(adminId);
    latestRefreshToken = login.refreshToken;
  });

  it("rotates refresh tokens and revokes on logout", async () => {
    const oldToken = latestRefreshToken;
    const rotated = await refreshUserSession(oldToken, "Android Pixel");
    expect(rotated.refreshToken).not.toBe(oldToken);
    latestRefreshToken = rotated.refreshToken;

    // Reusing rotated token must fail
    await expect(refreshUserSession(oldToken)).rejects.toThrow();

    // Concurrent refresh attempts with the same token must allow only one winner
    const concurrent = await Promise.allSettled([
      refreshUserSession(latestRefreshToken, "Device A"),
      refreshUserSession(latestRefreshToken, "Device B"),
    ]);
    const fulfilled = concurrent.filter((r) => r.status === "fulfilled");
    const rejected = concurrent.filter((r) => r.status === "rejected");
    expect(fulfilled).toHaveLength(1);
    expect(rejected).toHaveLength(1);
    if (fulfilled[0]?.status === "fulfilled") {
      latestRefreshToken = fulfilled[0].value.refreshToken;
    }

    // Logout revokes current token
    await logoutUserSession(latestRefreshToken);
    await expect(refreshUserSession(latestRefreshToken)).rejects.toThrow();
  });

  it("creates households and enforces admin-only member addition", async () => {
    const memberReg = await registerUser({
      email: memberEmail,
      password: "Password123!",
      displayName: "Core Member",
    });
    memberId = memberReg.user.id;
    createdUserIds.push(memberId);

    const household = await createHousehold(adminId, {
      name: `Test Family ${runId}`,
    });
    createdHouseholdIds.push(household.id);
    expect(household.role).toBe("ADMIN");

    const added = await addHouseholdMember(adminId, household.id, {
      email: memberEmail,
      role: "MEMBER",
    });
    expect(added.userId).toBe(memberId);
    expect(added.role).toBe("MEMBER");

    // Non-admin member cannot add another member
    await expect(
      addHouseholdMember(memberId, household.id, {
        email: adminEmail,
        role: "MEMBER",
      })
    ).rejects.toThrow("Only household admins");

    const profile = await getUserProfile(memberId);
    expect(profile.households.some((h) => h.id === household.id)).toBe(true);
  });
});
