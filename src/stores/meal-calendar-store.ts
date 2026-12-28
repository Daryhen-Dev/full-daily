import { create } from "zustand";
import { apiRequest, ApiClientError } from "@/lib/api/client";
import { addDaysIsoDate, getMondayIsoDate } from "@/modules/meals/week-utils";
import type {
  CreateCalendarInput,
  CreateMealEntryInput,
  MealTypeValue,
  UpdateMealEntryInput,
} from "@/modules/meals/meals.schemas";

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

export interface MealCalendarSummary {
  id: string;
  name: string;
  visibility: "PRIVATE" | "HOUSEHOLD";
  ownerUserId: string;
  ownerName: string;
  householdId: string | null;
  householdName: string | null;
  createdAt: string;
}

export interface MealEntryItem {
  id: string;
  calendarId: string;
  date: string;
  mealType: MealTypeValue;
  customTitle: string | null;
  recipeId: string | null;
  recipeTitle: string | null;
  notes: string | null;
  assignedCookId: string | null;
  assignedCookName: string | null;
  createdById: string;
  createdAt: string;
  updatedAt: string;
}

interface MealCalendarState {
  user: SessionUser | null;
  households: HouseholdSummary[];
  calendars: MealCalendarSummary[];
  selectedCalendarId: string | null;
  weekStart: string;
  entries: MealEntryItem[];
  isInitializing: boolean;
  isLoadingEntries: boolean;
  error: string | null;

  loadSessionAndCalendars: () => Promise<boolean>;
  selectCalendar: (calendarId: string) => Promise<void>;
  goToPreviousWeek: () => Promise<void>;
  goToNextWeek: () => Promise<void>;
  goToCurrentWeek: () => Promise<void>;
  fetchWeekEntries: (calendarId?: string, weekStart?: string) => Promise<void>;
  createCalendar: (input: CreateCalendarInput) => Promise<MealCalendarSummary>;
  createEntry: (input: CreateMealEntryInput) => Promise<MealEntryItem>;
  updateEntry: (
    entryId: string,
    input: UpdateMealEntryInput
  ) => Promise<MealEntryItem>;
  deleteEntry: (entryId: string) => Promise<void>;
  logout: () => Promise<void>;
  clearError: () => void;
}

export const useMealCalendarStore = create<MealCalendarState>((set, get) => ({
  user: null,
  households: [],
  calendars: [],
  selectedCalendarId: null,
  weekStart: getMondayIsoDate(),
  entries: [],
  isInitializing: true,
  isLoadingEntries: false,
  error: null,

  loadSessionAndCalendars: async () => {
    set({ isInitializing: true, error: null });
    try {
      const profile = await apiRequest<{
        user: SessionUser;
        households: HouseholdSummary[];
      }>("/api/v1/auth/me");

      const calendars = await apiRequest<MealCalendarSummary[]>(
        "/api/v1/meals/calendars"
      );

      const currentSelected = get().selectedCalendarId;
      const nextSelected =
        calendars.find((c) => c.id === currentSelected)?.id ??
        calendars[0]?.id ??
        null;

      set({
        user: profile.user,
        households: profile.households,
        calendars,
        selectedCalendarId: nextSelected,
        isInitializing: false,
      });

      if (nextSelected) {
        await get().fetchWeekEntries(nextSelected, get().weekStart);
      } else {
        set({ entries: [] });
      }

      return true;
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        set({
          user: null,
          households: [],
          calendars: [],
          selectedCalendarId: null,
          entries: [],
          isInitializing: false,
        });
        return false;
      }

      set({
        error: err instanceof Error ? err.message : "Failed to load data",
        isInitializing: false,
      });
      return false;
    }
  },

  fetchWeekEntries: async (calendarIdArg, weekStartArg) => {
    const calendarId = calendarIdArg ?? get().selectedCalendarId;
    const weekStart = weekStartArg ?? get().weekStart;
    if (!calendarId) {
      set({ entries: [] });
      return;
    }

    set({ isLoadingEntries: true, error: null });
    try {
      const data = await apiRequest<{
        weekStart: string;
        entries: MealEntryItem[];
      }>(
        `/api/v1/meals/calendars/${calendarId}/entries?weekStart=${encodeURIComponent(
          weekStart
        )}`
      );
      set({ entries: data.entries, isLoadingEntries: false });
    } catch (err) {
      set({
        error:
          err instanceof Error ? err.message : "Failed to load meal entries",
        isLoadingEntries: false,
      });
    }
  },

  selectCalendar: async (calendarId) => {
    set({ selectedCalendarId: calendarId });
    await get().fetchWeekEntries(calendarId, get().weekStart);
  },

  goToPreviousWeek: async () => {
    const nextWeek = addDaysIsoDate(get().weekStart, -7);
    set({ weekStart: nextWeek });
    await get().fetchWeekEntries(get().selectedCalendarId ?? undefined, nextWeek);
  },

  goToNextWeek: async () => {
    const nextWeek = addDaysIsoDate(get().weekStart, 7);
    set({ weekStart: nextWeek });
    await get().fetchWeekEntries(get().selectedCalendarId ?? undefined, nextWeek);
  },

  goToCurrentWeek: async () => {
    const current = getMondayIsoDate();
    set({ weekStart: current });
    await get().fetchWeekEntries(get().selectedCalendarId ?? undefined, current);
  },

  createCalendar: async (input) => {
    const created = await apiRequest<MealCalendarSummary>(
      "/api/v1/meals/calendars",
      {
        method: "POST",
        body: JSON.stringify(input),
      }
    );
    set((state) => ({
      calendars: [...state.calendars, created],
      selectedCalendarId: created.id,
      entries: [],
    }));
    await get().fetchWeekEntries(created.id, get().weekStart);
    return created;
  },

  createEntry: async (input) => {
    const calendarId = get().selectedCalendarId;
    if (!calendarId) {
      throw new Error("Please select or create a calendar first");
    }

    const created = await apiRequest<MealEntryItem>(
      `/api/v1/meals/calendars/${calendarId}/entries`,
      {
        method: "POST",
        body: JSON.stringify(input),
      }
    );
    await get().fetchWeekEntries(calendarId, get().weekStart);
    return created;
  },

  updateEntry: async (entryId, input) => {
    const updated = await apiRequest<MealEntryItem>(
      `/api/v1/meals/entries/${entryId}`,
      {
        method: "PATCH",
        body: JSON.stringify(input),
      }
    );
    await get().fetchWeekEntries(
      get().selectedCalendarId ?? undefined,
      get().weekStart
    );
    return updated;
  },

  deleteEntry: async (entryId) => {
    await apiRequest<{ deleted: boolean; id: string }>(
      `/api/v1/meals/entries/${entryId}`,
      { method: "DELETE" }
    );
    set((state) => ({
      entries: state.entries.filter((e) => e.id !== entryId),
    }));
  },

  logout: async () => {
    await apiRequest("/api/v1/auth/logout", { method: "POST" }).catch(() => {});
    set({
      user: null,
      households: [],
      calendars: [],
      selectedCalendarId: null,
      entries: [],
    });
  },

  clearError: () => set({ error: null }),
}));
