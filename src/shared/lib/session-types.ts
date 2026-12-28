export interface SessionUser {
  id: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
}

export interface HouseholdMemberSummary {
  userId: string;
  email: string;
  displayName: string;
  avatarUrl: string | null;
  role: "ADMIN" | "MEMBER";
}

export interface HouseholdSummary {
  id: string;
  name: string;
  role: "ADMIN" | "MEMBER";
  members: HouseholdMemberSummary[];
}
