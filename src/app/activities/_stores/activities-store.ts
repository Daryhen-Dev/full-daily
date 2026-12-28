import { create } from "zustand";
import { apiRequest, ApiClientError } from "@/shared/lib/api/client";
import type {
  HouseholdSummary,
  SessionUser,
} from "@/shared/lib/session-types";
import type {
  ActivityPriorityValue,
  ActivityStatusValue,
  CreateActivityCategoryInput,
  CreateActivityInput,
  CreateActivityListInput,
  UpdateActivityInput,
} from "@/modules/activities/activities.schemas";

export interface ActivityListSummary {
  id: string;
  name: string;
  color: string;
  visibility: "PRIVATE" | "HOUSEHOLD";
  ownerUserId: string;
  ownerName: string;
  householdId: string | null;
  householdName: string | null;
  activityCount: number;
  createdAt: string;
}

export interface ActivityCategorySummary {
  id: string;
  name: string;
  color: string;
  visibility: "PRIVATE" | "HOUSEHOLD";
  ownerUserId: string;
  householdId: string | null;
  householdName: string | null;
  createdAt: string;
}

export interface ActivityItem {
  id: string;
  listId: string;
  listName?: string;
  listColor?: string;
  listVisibility?: "PRIVATE" | "HOUSEHOLD";
  householdName?: string | null;
  categoryId: string;
  categoryName: string;
  categoryColor: string;
  title: string;
  description: string | null;
  status: ActivityStatusValue;
  priority: ActivityPriorityValue;
  scheduledAt: string;
  completedAt: string | null;
  assignedToId: string | null;
  assignedToName: string | null;
  createdById: string;
  createdAt: string;
  updatedAt: string;
}

export type ActivityListStatusFilter = ActivityStatusValue | "ALL" | "OVERDUE";

interface ActivitiesState {
  user: SessionUser | null;
  households: HouseholdSummary[];
  lists: ActivityListSummary[];
  categories: ActivityCategorySummary[];
  selectedListId: string | null;
  items: ActivityItem[];
  allItems: ActivityItem[];
  statusFilter: ActivityListStatusFilter;
  priorityFilter: ActivityPriorityValue | "ALL";
  categoryFilter: string | "ALL";
  isInitializing: boolean;
  isLoadingItems: boolean;
  isLoadingAllItems: boolean;
  error: string | null;

  loadSessionAndData: () => Promise<boolean>;
  selectList: (listId: string) => Promise<void>;
  fetchItems: (listId?: string) => Promise<void>;
  fetchAllItems: () => Promise<void>;
  setStatusFilter: (status: ActivityListStatusFilter) => void;
  setPriorityFilter: (priority: ActivityPriorityValue | "ALL") => void;
  setCategoryFilter: (categoryId: string | "ALL") => void;
  createList: (input: CreateActivityListInput) => Promise<ActivityListSummary>;
  createCategory: (
    input: CreateActivityCategoryInput
  ) => Promise<ActivityCategorySummary>;
  createActivity: (
    listId: string,
    input: CreateActivityInput
  ) => Promise<ActivityItem>;
  updateActivity: (
    activityId: string,
    input: UpdateActivityInput
  ) => Promise<ActivityItem>;
  toggleDone: (item: ActivityItem) => Promise<void>;
  deleteActivity: (activityId: string) => Promise<void>;
  logout: () => Promise<void>;
}

export const useActivitiesStore = create<ActivitiesState>((set, get) => ({
  user: null,
  households: [],
  lists: [],
  categories: [],
  selectedListId: null,
  items: [],
  allItems: [],
  statusFilter: "ALL",
  priorityFilter: "ALL",
  categoryFilter: "ALL",
  isInitializing: true,
  isLoadingItems: false,
  isLoadingAllItems: false,
  error: null,

  loadSessionAndData: async () => {
    set({ isInitializing: true, error: null });
    try {
      const [profile, lists, categories, allItems] = await Promise.all([
        apiRequest<{ user: SessionUser; households: HouseholdSummary[] }>(
          "/api/v1/auth/me"
        ),
        apiRequest<ActivityListSummary[]>("/api/v1/activities/lists"),
        apiRequest<ActivityCategorySummary[]>("/api/v1/activities/categories"),
        apiRequest<ActivityItem[]>("/api/v1/activities/items"),
      ]);

      const currentSelected = get().selectedListId;
      const nextSelected =
        lists.find((l) => l.id === currentSelected)?.id ?? lists[0]?.id ?? null;

      set({
        user: profile.user,
        households: profile.households,
        lists,
        categories,
        allItems,
        selectedListId: nextSelected,
        isInitializing: false,
      });

      if (nextSelected) {
        await get().fetchItems(nextSelected);
      } else {
        set({ items: [] });
      }
      return true;
    } catch (err) {
      if (err instanceof ApiClientError && err.status === 401) {
        set({
          user: null,
          households: [],
          lists: [],
          categories: [],
          selectedListId: null,
          items: [],
          allItems: [],
          isInitializing: false,
        });
        return false;
      }
      set({
        error:
          err instanceof Error
            ? err.message
            : "No se pudieron cargar las actividades",
        isInitializing: false,
      });
      return false;
    }
  },

  fetchItems: async (listIdArg) => {
    const listId = listIdArg ?? get().selectedListId;
    if (!listId) {
      set({ items: [] });
      return;
    }
    set({ isLoadingItems: true, error: null });
    try {
      const items = await apiRequest<ActivityItem[]>(
        `/api/v1/activities/lists/${listId}/items`
      );
      set({ items, isLoadingItems: false });
    } catch (err) {
      set({
        error:
          err instanceof Error
            ? err.message
            : "No se pudieron cargar las actividades",
        isLoadingItems: false,
      });
    }
  },

  fetchAllItems: async () => {
    set({ isLoadingAllItems: true, error: null });
    try {
      const allItems = await apiRequest<ActivityItem[]>(
        "/api/v1/activities/items"
      );
      set({ allItems, isLoadingAllItems: false });
    } catch (err) {
      set({
        error:
          err instanceof Error
            ? err.message
            : "No se pudieron cargar las actividades",
        isLoadingAllItems: false,
      });
    }
  },

  selectList: async (listId) => {
    set({ selectedListId: listId });
    await get().fetchItems(listId);
  },

  setStatusFilter: (statusFilter) => set({ statusFilter }),
  setPriorityFilter: (priorityFilter) => set({ priorityFilter }),
  setCategoryFilter: (categoryFilter) => set({ categoryFilter }),

  createList: async (input) => {
    const created = await apiRequest<ActivityListSummary>(
      "/api/v1/activities/lists",
      {
        method: "POST",
        body: JSON.stringify(input),
      }
    );
    set((state) => ({
      lists: [...state.lists, created],
      selectedListId: created.id,
      items: [],
    }));
    await get().fetchItems(created.id);
    return created;
  },

  createCategory: async (input) => {
    const created = await apiRequest<ActivityCategorySummary>(
      "/api/v1/activities/categories",
      {
        method: "POST",
        body: JSON.stringify(input),
      }
    );
    set((state) => ({
      categories: [...state.categories, created].sort((a, b) =>
        a.name.localeCompare(b.name)
      ),
    }));
    return created;
  },

  createActivity: async (listId, input) => {
    const created = await apiRequest<ActivityItem>(
      `/api/v1/activities/lists/${listId}/items`,
      {
        method: "POST",
        body: JSON.stringify(input),
      }
    );
    if (get().selectedListId !== listId) {
      set({ selectedListId: listId });
    }
    await Promise.all([get().fetchItems(listId), get().fetchAllItems()]);
    return created;
  },

  updateActivity: async (activityId, input) => {
    const updated = await apiRequest<ActivityItem>(
      `/api/v1/activities/items/${activityId}`,
      {
        method: "PATCH",
        body: JSON.stringify(input),
      }
    );
    await Promise.all([
      get().fetchItems(get().selectedListId ?? undefined),
      get().fetchAllItems(),
    ]);
    return updated;
  },

  toggleDone: async (item) => {
    const nextStatus: ActivityStatusValue =
      item.status === "DONE" ? "TODO" : "DONE";
    await get().updateActivity(item.id, { status: nextStatus });
  },

  deleteActivity: async (activityId) => {
    await apiRequest<{ deleted: boolean; id: string }>(
      `/api/v1/activities/items/${activityId}`,
      { method: "DELETE" }
    );
    set((state) => ({
      items: state.items.filter((i) => i.id !== activityId),
      allItems: state.allItems.filter((i) => i.id !== activityId),
    }));
  },

  logout: async () => {
    await apiRequest("/api/v1/auth/logout", { method: "POST" }).catch(() => {});
    set({
      user: null,
      households: [],
      lists: [],
      categories: [],
      selectedListId: null,
      items: [],
      allItems: [],
    });
  },
}));
