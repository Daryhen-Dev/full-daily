import { prisma } from "@/shared/lib/prisma";
import {
  ConflictError,
  ForbiddenError,
  NotFoundError,
  UnauthorizedError,
} from "@/shared/lib/api/errors";
import { hashPassword, verifyPassword } from "@/shared/lib/auth/password";
import {
  generateRefreshToken,
  getRefreshTokenExpiresAt,
  hashRefreshToken,
  signAccessToken,
} from "@/shared/lib/auth/jwt";
import type {
  AddHouseholdMemberInput,
  CreateHouseholdInput,
  LoginInput,
  RegisterInput,
} from "@/modules/core/core.schemas";

export interface PublicUser {
  id: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  createdAt: string;
}

export interface AuthResult {
  user: PublicUser;
  accessToken: string;
  refreshToken: string;
}

function toPublicUser(user: {
  id: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  createdAt: Date;
}): PublicUser {
  return {
    id: user.id,
    email: user.email,
    displayName: user.displayName,
    avatarUrl: user.avatarUrl,
    createdAt: user.createdAt.toISOString(),
  };
}

async function issueTokensForUser(
  user: {
    id: string;
    email: string;
    displayName: string;
    avatarUrl: string | null;
    createdAt: Date;
  },
  deviceName?: string
): Promise<AuthResult> {
  const accessToken = await signAccessToken({
    sub: user.id,
    email: user.email,
    displayName: user.displayName,
  });

  const refreshToken = generateRefreshToken();
  const tokenHash = hashRefreshToken(refreshToken);

  await prisma.refreshToken.create({
    data: {
      userId: user.id,
      tokenHash,
      deviceName: deviceName || null,
      expiresAt: getRefreshTokenExpiresAt(),
    },
  });

  return {
    user: toPublicUser(user),
    accessToken,
    refreshToken,
  };
}

export async function registerUser(input: RegisterInput): Promise<AuthResult> {
  const existing = await prisma.user.findUnique({
    where: { email: input.email },
    select: { id: true },
  });

  if (existing) {
    throw new ConflictError("An account with this email already exists");
  }

  const passwordHash = await hashPassword(input.password);

  const user = await prisma.user.create({
    data: {
      email: input.email,
      passwordHash,
      displayName: input.displayName,
    },
  });

  return issueTokensForUser(user, input.deviceName);
}

export async function loginUser(input: LoginInput): Promise<AuthResult> {
  const user = await prisma.user.findUnique({
    where: { email: input.email },
  });

  if (!user) {
    throw new UnauthorizedError("Invalid email or password");
  }

  const valid = await verifyPassword(input.password, user.passwordHash);
  if (!valid) {
    throw new UnauthorizedError("Invalid email or password");
  }

  return issueTokensForUser(user, input.deviceName);
}

export async function refreshUserSession(
  rawRefreshToken: string,
  deviceName?: string
): Promise<AuthResult> {
  const tokenHash = hashRefreshToken(rawRefreshToken);
  const now = new Date();

  const stored = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    include: { user: true },
  });

  if (!stored || stored.revokedAt || stored.expiresAt <= now) {
    throw new UnauthorizedError("Invalid or expired refresh token");
  }

  // Atomically consume the single-use refresh token to prevent concurrent replay
  const revoked = await prisma.refreshToken.updateMany({
    where: {
      id: stored.id,
      revokedAt: null,
      expiresAt: { gt: now },
    },
    data: { revokedAt: now },
  });

  if (revoked.count !== 1) {
    throw new UnauthorizedError("Invalid or expired refresh token");
  }

  return issueTokensForUser(
    stored.user,
    deviceName ?? stored.deviceName ?? undefined
  );
}

export async function logoutUserSession(rawRefreshToken: string): Promise<void> {
  const tokenHash = hashRefreshToken(rawRefreshToken);
  await prisma.refreshToken.updateMany({
    where: {
      tokenHash,
      revokedAt: null,
    },
    data: {
      revokedAt: new Date(),
    },
  });
}

export async function getUserProfile(userId: string) {
  const user = await prisma.user.findUnique({
    where: { id: userId },
    include: {
      memberships: {
        include: {
          household: {
            include: {
              members: {
                include: {
                  user: {
                    select: {
                      id: true,
                      email: true,
                      displayName: true,
                      avatarUrl: true,
                    },
                  },
                },
                orderBy: { joinedAt: "asc" },
              },
            },
          },
        },
        orderBy: { joinedAt: "asc" },
      },
    },
  });

  if (!user) {
    throw new NotFoundError("User not found");
  }

  return {
    user: toPublicUser(user),
    households: user.memberships.map((m) => ({
      id: m.household.id,
      name: m.household.name,
      role: m.role,
      members: m.household.members.map((hm) => ({
        userId: hm.user.id,
        email: hm.user.email,
        displayName: hm.user.displayName,
        avatarUrl: hm.user.avatarUrl,
        role: hm.role,
      })),
    })),
  };
}

export async function listUserHouseholds(userId: string) {
  const profile = await getUserProfile(userId);
  return profile.households;
}

export async function createHousehold(
  userId: string,
  input: CreateHouseholdInput
) {
  const household = await prisma.household.create({
    data: {
      name: input.name,
      createdById: userId,
      members: {
        create: {
          userId,
          role: "ADMIN",
        },
      },
    },
    include: {
      members: {
        include: {
          user: {
            select: {
              id: true,
              email: true,
              displayName: true,
              avatarUrl: true,
            },
          },
        },
      },
    },
  });

  return {
    id: household.id,
    name: household.name,
    role: "ADMIN" as const,
    members: household.members.map((hm) => ({
      userId: hm.user.id,
      email: hm.user.email,
      displayName: hm.user.displayName,
      avatarUrl: hm.user.avatarUrl,
      role: hm.role,
    })),
  };
}

export async function addHouseholdMember(
  actorUserId: string,
  householdId: string,
  input: AddHouseholdMemberInput
) {
  const actorMembership = await prisma.householdMember.findUnique({
    where: {
      householdId_userId: {
        householdId,
        userId: actorUserId,
      },
    },
  });

  if (!actorMembership) {
    throw new ForbiddenError("You are not a member of this household");
  }

  if (actorMembership.role !== "ADMIN") {
    throw new ForbiddenError("Only household admins can add members");
  }

  const targetUser = await prisma.user.findUnique({
    where: { email: input.email },
    select: {
      id: true,
      email: true,
      displayName: true,
      avatarUrl: true,
    },
  });

  if (!targetUser) {
    throw new NotFoundError("No user found with that email");
  }

  const existingMember = await prisma.householdMember.findUnique({
    where: {
      householdId_userId: {
        householdId,
        userId: targetUser.id,
      },
    },
  });

  if (existingMember) {
    throw new ConflictError("User is already a member of this household");
  }

  const created = await prisma.householdMember.create({
    data: {
      householdId,
      userId: targetUser.id,
      role: input.role,
    },
  });

  return {
    userId: targetUser.id,
    email: targetUser.email,
    displayName: targetUser.displayName,
    avatarUrl: targetUser.avatarUrl,
    role: created.role,
  };
}
